use std::net::{IpAddr, Ipv4Addr, Ipv6Addr, SocketAddr};
use std::time::Duration;

use reqwest::redirect::Policy;
use url::Url;

const MAX_WEB_BYTES: usize = 5 * 1024 * 1024;
const WEB_FETCH_TIMEOUT_MS: u64 = 15_000;

fn is_blocked_ipv4(ip: Ipv4Addr) -> bool {
    let [a, b, _, _] = ip.octets();
    let is_cgnat = a == 100 && (64..=127).contains(&b);
    let is_benchmark = a == 198 && (18..=19).contains(&b);
    ip.is_loopback()
        || ip.is_private()
        || ip.is_link_local()
        || ip.is_unspecified()
        || ip.is_broadcast()
        || ip.is_documentation()
        || ip.is_multicast()
        || is_cgnat
        || is_benchmark
}

fn is_blocked_ipv6(ip: Ipv6Addr) -> bool {
    if let Some(v4) = ip.to_ipv4_mapped() {
        return is_blocked_ipv4(v4);
    }
    let first = ip.segments()[0];
    let is_ula = (first & 0xfe00) == 0xfc00;
    let is_link_local = (first & 0xffc0) == 0xfe80;
    ip.is_loopback() || ip.is_unspecified() || ip.is_multicast() || is_ula || is_link_local
}

pub fn is_blocked_ip(ip: IpAddr) -> bool {
    match ip {
        IpAddr::V4(v4) => is_blocked_ipv4(v4),
        IpAddr::V6(v6) => is_blocked_ipv6(v6),
    }
}

pub fn parse_public_url(raw: &str) -> Result<Url, String> {
    let parsed = Url::parse(raw.trim()).map_err(|err| format!("Invalid URL: {err}"))?;
    if parsed.scheme() != "http" && parsed.scheme() != "https" {
        return Err("Only public http(s) URLs are allowed.".to_string());
    }
    if !parsed.username().is_empty() || parsed.password().is_some() {
        return Err("URLs with embedded credentials are not allowed.".to_string());
    }
    let host = parsed
        .host_str()
        .ok_or_else(|| "URL is missing a hostname.".to_string())?
        .to_ascii_lowercase();
    if host == "localhost" || host.ends_with(".localhost") {
        return Err("Localhost URLs are not allowed.".to_string());
    }
    Ok(parsed)
}

pub fn is_allowed_html_content_type(header: Option<&str>) -> bool {
    let Some(raw) = header else {
        return false;
    };
    let mime = raw
        .split(';')
        .next()
        .map(str::trim)
        .unwrap_or_default()
        .to_ascii_lowercase();
    mime == "text/html" || mime == "application/xhtml+xml"
}

async fn resolve_public_addr(host: &str, port: u16) -> Result<SocketAddr, String> {
    let addrs: Vec<SocketAddr> = tokio::net::lookup_host((host, port))
        .await
        .map_err(|err| format!("DNS resolution failed: {err}"))?
        .collect();

    if addrs.is_empty() {
        return Err("DNS returned no addresses for host.".to_string());
    }

    for addr in &addrs {
        if is_blocked_ip(addr.ip()) {
            return Err("Resolved IP address is private or loopback.".to_string());
        }
    }

    addrs
        .into_iter()
        .next()
        .ok_or_else(|| "DNS returned no valid address.".to_string())
}

async fn read_bounded_html(mut response: reqwest::Response) -> Result<String, String> {
    if let Some(len) = response.content_length()
        && len > MAX_WEB_BYTES as u64
    {
        return Err(format!(
            "Response body exceeds maximum allowed size of {MAX_WEB_BYTES} bytes."
        ));
    }

    let mut buffer = Vec::new();
    while let Some(chunk) = response
        .chunk()
        .await
        .map_err(|err| format!("Failed reading response body: {err}"))?
    {
        if buffer.len().saturating_add(chunk.len()) > MAX_WEB_BYTES {
            return Err(format!(
                "Response body exceeds maximum allowed size of {MAX_WEB_BYTES} bytes."
            ));
        }
        buffer.extend_from_slice(&chunk);
    }

    Ok(String::from_utf8_lossy(&buffer).into_owned())
}

#[tauri::command]
pub async fn fetch_web_html(url: String) -> Result<String, String> {
    let parsed = parse_public_url(&url)?;
    let host = parsed
        .host_str()
        .ok_or_else(|| "URL is missing a hostname.".to_string())?;
    let port = parsed
        .port_or_known_default()
        .ok_or_else(|| "URL has no known port.".to_string())?;
    let pinned_addr = resolve_public_addr(host, port).await?;

    let client = reqwest::Client::builder()
        .resolve(host, pinned_addr)
        .redirect(Policy::none())
        .timeout(Duration::from_millis(WEB_FETCH_TIMEOUT_MS))
        .build()
        .map_err(|err| format!("Failed to initialize HTTP client: {err}"))?;

    let response = client
        .get(parsed.as_str())
        .send()
        .await
        .map_err(|err| format!("Fetch failed: {err}"))?;

    if !response.status().is_success() {
        return Err(format!("Fetch failed with status {}.", response.status()));
    }

    let content_type = response
        .headers()
        .get(reqwest::header::CONTENT_TYPE)
        .and_then(|val| val.to_str().ok());
    if !is_allowed_html_content_type(content_type) {
        return Err("URL did not return HTML content.".to_string());
    }

    read_bounded_html(response).await
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn blocks_private_and_loopback_ips() {
        let blocked = [
            "127.0.0.1",
            "10.0.0.1",
            "172.16.0.1",
            "192.168.1.1",
            "169.254.169.254",
            "0.0.0.0",
            "100.64.0.1",
            "::1",
            "fc00::1",
            "fe80::1",
            "::ffff:127.0.0.1",
        ];
        for raw in blocked {
            let ip: IpAddr = raw.parse().expect("valid test IP");
            assert!(is_blocked_ip(ip), "expected {raw} to be blocked");
        }
    }

    #[test]
    fn allows_public_ips() {
        let allowed = ["93.184.216.34", "1.1.1.1", "2606:2800:220:1:248:1893:25c8:1946"];
        for raw in allowed {
            let ip: IpAddr = raw.parse().expect("valid test IP");
            assert!(!is_blocked_ip(ip), "expected {raw} to be allowed");
        }
    }

    #[test]
    fn rejects_invalid_or_credentialed_urls() {
        assert!(parse_public_url("file:///etc/passwd").is_err());
        assert!(parse_public_url("https://user:pass@example.com").is_err());
        assert!(parse_public_url("http://localhost:11434").is_err());
        assert!(parse_public_url("https://example.com/article").is_ok());
    }

    #[test]
    fn validates_html_content_type_strictly() {
        assert!(is_allowed_html_content_type(Some("text/html; charset=utf-8")));
        assert!(is_allowed_html_content_type(Some("application/xhtml+xml")));
        assert!(!is_allowed_html_content_type(Some("image/svg+xml")));
        assert!(!is_allowed_html_content_type(Some("text/plain; x=text/html")));
        assert!(!is_allowed_html_content_type(None));
    }
}
