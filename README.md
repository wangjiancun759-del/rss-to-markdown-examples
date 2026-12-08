# rss-to-markdown-examples

Examples for calling the [RSS to Markdown](https://apify.com/duongtuanvu1111/rss-to-markdown) actor on Apify from curl, Python, JavaScript and n8n.

The actor takes RSS/Atom feed URLs (or plain blog URLs, it finds the feed) and returns one row per article with the full text as clean Markdown, plus `title`, `author`, `published`, `summary`, `wordCount`, `language`, `feedTitle`, `feedUrl`, `contentSource`, `status`, `error` and `scrapedAt`. With `onlyNew` on (the default), scheduled runs return only articles that earlier runs have not returned.

This repo contains examples only, not the actor's source code.

## Quick start

1. Create a free Apify account and copy your API token from **Console > Settings > API & Integrations**.
2. Export it (never commit it):

   ```bash
   export APIFY_TOKEN=your_token_here
   ```

3. Run one of the examples:

   ```bash
   bash examples/curl.sh

   pip install apify-client
   python examples/python_example.py

   npm install apify-client
   node examples/javascript_example.mjs
   ```

## Input

```json
{
    "feeds": ["https://jvns.ca/atom.xml", "https://simonwillison.net"],
    "maxItemsPerFeed": 10,
    "onlyNew": true,
    "fullText": true,
    "sinceDays": 7
}
```

| Field | Default | Meaning |
|---|---|---|
| `feeds` | two sample feeds | Feed or site URLs. |
| `maxItemsPerFeed` | 10 | Max articles per feed per run (1-1000). Main cost control. |
| `onlyNew` | `true` | Return only articles not returned by earlier runs. |
| `fullText` | `true` | Download each article page and extract the main text. Off = feed text only. |
| `sinceDays` | empty | Skip articles older than N days. Undated articles are kept. |

## About `onlyNew` and API calls

The "seen" memory lives in a key-value store named `rss-to-markdown-seen` in your account. Each saved task has its own memory; all direct runs of the actor share one. If you run more than one pipeline, create one saved task per pipeline in the Apify Console and call the task endpoint instead:

```
POST https://api.apify.com/v2/actor-tasks/<YOUR_TASK_ID>/run-sync-get-dataset-items
```

## Files

- `examples/curl.sh`: synchronous run, prints the dataset items as JSON.
- `examples/python_example.py`: `apify-client` for Python, prints title, word count and the first lines of Markdown.
- `examples/javascript_example.mjs`: same with `apify-client` for Node.js.
- `n8n/workflow.json`: daily Slack digest (Schedule, HTTP Request, Code, Slack). Import via **Workflows > Import from file**.
- `INTEGRATION.md`: step-by-step guides for n8n, Make, Zapier/webhooks, LangChain, LlamaIndex and Google Sheets.

## Pricing

$1.80 per 1,000 articles returned (lower on Silver and Gold plans), platform usage included. Articles skipped by `onlyNew` or `sinceDays` are not charged.

## Links

- Actor page: https://apify.com/duongtuanvu1111/rss-to-markdown
- API reference for the actor: https://apify.com/duongtuanvu1111/rss-to-markdown/api
- Apify API docs: https://docs.apify.com/api/v2
