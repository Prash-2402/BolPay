-- Whether a fetched bill was much higher than last month, so the server itself can insist on a second yes (rule 6).
ALTER TABLE bill_fetches ADD COLUMN unusual BOOLEAN NOT NULL DEFAULT false;
