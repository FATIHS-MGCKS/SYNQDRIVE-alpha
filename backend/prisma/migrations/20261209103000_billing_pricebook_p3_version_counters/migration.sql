-- P3-PR1: monotonic price-version counter per price book (forward-only).
-- Re-enabling MAX(version_number)+1 allocators after this migration is forbidden.

CREATE TABLE billing_price_book_version_counters (
  price_book_id UUID NOT NULL,
  next_version_number INTEGER NOT NULL,
  CONSTRAINT billing_price_book_version_counters_pkey PRIMARY KEY (price_book_id),
  CONSTRAINT billing_price_book_version_counters_price_book_id_fkey
    FOREIGN KEY (price_book_id) REFERENCES billing_price_books(id) ON DELETE CASCADE,
  CONSTRAINT billing_price_book_version_counters_next_positive
    CHECK (next_version_number >= 1)
);

INSERT INTO billing_price_book_version_counters (price_book_id, next_version_number)
SELECT
  pb.id,
  COALESCE(MAX(bpv.version_number), 0) + 1
FROM billing_price_books pb
LEFT JOIN billing_price_versions bpv ON bpv.price_book_id = pb.id
GROUP BY pb.id;