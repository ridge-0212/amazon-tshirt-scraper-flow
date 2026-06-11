# Amazon Tshirt Product Scraper

Robomotion flow that searches Amazon for `tshirt`, reads the first 5 search result pages, opens each unique product detail page through in-page requests, and exports product data to CSV.

## Output

The flow writes:

```text
~/Downloads/amazon_tshirt_products.csv
```

Columns:

- `asin`
- `search_page`
- `search_position`
- `search_title`
- `product_url`
- `title`
- `description_1` through `description_5`
- `rating`
- `review_count`
- `http_status`
- `captcha`
- `error`

## Defaults

- Query: `tshirt`
- Pages: `5`

You can override these by injecting `msg.query`, `msg.pages`, or `msg.output_path`.

## Validate

```bash
robomotion validate .
```
