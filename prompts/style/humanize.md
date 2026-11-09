# Humanizer Rules (TOON Reference)
Anti-AI prose patterns. Use to audit or rewrite text to remove LLM signatures.

patterns[26]{id,tell,action}:
  1,not_x_but_y,"Not just X but Y; not X it is Y",State the fact directly. Keep only if correcting a real misconception
  2,melodramatic_closers,"One-line summaries at section ends like 'That is the real win.'",Cut the closer. End on the last concrete fact
  3,faux_depth,"At its core; the heart of the matter; what really matters",Replace with the exact specific claim
  4,staged_runup,"Let's dive in; here is what you need to know; Honestly?",Delete opener entirely
  5,phantom_objection,"To be clear; I am not saying; some might argue",Delete unless objection was actually raised
  6,forced_triads,"Three adjectives verbs or examples for fake balance",Pick the strongest single one or develop two
  7,repeated_openers,"Same subject starting consecutive sentences",Vary subject or merge sentences
  8,dash_spill,"Em-dash (—) or en-dash as universal clause glue",Use comma period colon or parens. Never use dashes for flow
  9,stacked_hedges,"Could potentially possibly",Keep single honest hedge or make plain statement
  10,hyphen_excess,"Hyphenating words after nouns",Hyphenate before noun only ('high-quality report' vs 'report is high quality')
  11,passive_avoidance,"Actions without clear actors",Use active voice to state who did what
  12,ai_buzzwords,"delve tapestry testament pivotal robust landscape vibrant intricate meticulous crucial enhance showcase underscore",Replace with plain words: study history proof key strong setting vivid detailed careful vital improve show highlight
  13,inflated_significance,"Stands as a testament; plays a key role; setting the stage",State only the verifiable event or fact
  14,vague_link,"Associated with; linked to; in connection with",Name exact relationship or keep minimal
  15,shallow_ing_tails,"Highlighting; underscoring; showcasing as sentence tail",State direct clause or delete rider
  16,sales_brochure,"Nestled; breathtaking; must-visit; renowned",Say what the place or item literally is
  17,fake_authority,"Experts argue; widely recognized",Name the specific source or remove claim
  18,is_are_avoidance,"Serves as; stands as; boasts; features",Use simple verbs: is are has
  19,bold_label_spam,"Bold headers on every bullet like **Item:** ...",Write clean prose or unbolded plain lists
  20,decorative_headers,"Emoji arrows Title Case or repeating doc title",Use sentence-case functional headers
  21,curly_quotes,"Smart curly quotes where plain ASCII is standard",Use standard straight quotes
  22,chatbot_residue,"Certainly! Great question! I hope this helps! Feel free to ask",Delete completely
  23,limitation_disclaimers,"As of my last update; while details are limited",State missing fact directly or omit
  24,repeated_title_opener,"First sentence repeats heading verbatim",Delete first sentence
  25,meta_commentary,"Writing about the document structure instead of subject",Write about the subject directly
  26,re_explaining_context,"Summarizing prompt and problem before giving decision",Lead with the decision or output first

