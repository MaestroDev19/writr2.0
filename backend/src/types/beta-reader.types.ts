export type { BetaShareRow, CreateBetaShareInput } from "../services/beta_reader.service.js";

export interface BetaReaderInput {
  owner_id: string;
  title: string;
  content: string;
  expiresInDays?: number;
}

export interface BetaReaderResponse extends Omit<BetaReaderInput, "expiresInDays"> {
  id: string;
  token: string;
  expires_at: string;
  created_at: string;
}

export interface BetaSharePublicView {
  title: string;
  content: string;
  expires_at: string;
}
