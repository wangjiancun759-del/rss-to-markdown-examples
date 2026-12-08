# Integration guide

How to connect [RSS to Markdown](https://apify.com/duongtuanvu1111/rss-to-markdown) to the tools around it. Every recipe uses the same idea: run the actor (on a schedule or from your tool), then read the run's dataset, one item per article.

## Before you start

1. Get your Apify API token from **Console > Settings > API & Integrations**. Store it as a credential or environment variable in your tool. Never paste it into a URL that ends up in logs or a shared sheet.
2. Create a **saved task** for each pipeline: open the actor page, set your input, click **Save as a new task**. Each task has its own `onlyNew` memory (stored in the key-value store `rss-to-markdown-seen`). Runs started directly on the actor share one memory, so two pipelines calling the actor directly would take each other's new articles.
3. Pick the endpoint:
   - Task, wait for results (simplest): `POST https://api.apify.com/v2/actor-tasks/<TASK_ID>/run-sync-get-dataset-items`
   - Actor, wait for results: `POST https://api.apify.com/v2/acts/duongtuanvu1111~rss-to-markdown/run-sync-get-dataset-items`
   - Results of the last successful task run: `GET https://api.apify.com/v2/actor-tasks/<TASK_ID>/runs/last/dataset/items?status=SUCCEEDED`

   Send the token as the header `Authorization: Bearer <token>`. The `run-sync` endpoints wait at most 300 seconds. With a few dozen feeds and `maxItemsPerFeed` at 10 that is plenty; for hundreds of feeds, schedule the task in Apify and read the last run instead.

Each item has `feedTitle`, `feedUrl`, `articleUrl`, `title`, `author`, `published`, `summary`, `markdown`, `wordCount`, `language`, `contentSource`, `status`, `error`, `scrapedAt`. Filter on `status == "ok"` if you only want articles that were read without problems. A run with no new articles returns an empty list.

## n8n

A ready workflow is in [`n8n/workflow.json`](n8n/workflow.json) (daily Slack digest).

1. In n8n, go to **Workflows > Import from file** and choose `workflow.json`.
2. Create a credential of type **Header Auth**: name `Authorization`, value `Bearer <your Apify token>`. Select it in the **Run RSS to Markdown** node.
3. In the same node, edit the JSON body: your `feeds`, `maxItemsPerFeed`, and keep `onlyNew: true`. To use a saved task instead, change the URL to `https://api.apify.com/v2/actor-tasks/<TASK_ID>/run-sync-get-dataset-items` and send an empty body `{}` (the task's saved input is used).
4. Open the **Post to Slack** node, select your Slack credential and channel.
5. Click **Execute workflow** once to test, then activate it.

Variations:

- **Notion**: replace the Slack node with a Notion node, **Create database page**, and map `title`, `articleUrl`, `published`, and `markdown` (Notion limits a text property to 2,000 characters, so put the full text in page content blocks or trim it).
- **LLM summary**: add an OpenAI / Anthropic / other LLM node between **Format digest** and Slack, with a prompt like "Summarize each article in two sentences" and `{{ $json.text }}` as input. For longer posts, send `markdown` per item instead of the teaser.
- **Email**: replace Slack with a **Send Email** or Gmail node, body `{{ $json.text }}`.

## Make (HTTP module)

1. Create a scenario and add **Tools > Basic trigger** or set the scenario schedule (clock icon) to run daily.
2. Add **HTTP > Make a request**:
   - URL: `https://api.apify.com/v2/actor-tasks/<TASK_ID>/run-sync-get-dataset-items` (or the actor URL above)
   - Method: `POST`
   - Headers: `Authorization` = `Bearer <your token>`, `Content-Type` = `application/json`
   - Body type: **Raw**, content type **JSON (application/json)**
   - Request content: `{}` for a task, or your input JSON for the actor
   - Parse response: **Yes**
   - Timeout: 300
3. Add **Flow control > Iterator** and map the response body array, so each article becomes one bundle.
4. Optional: add a **Filter** after the iterator with `status` equal to `ok`.
5. Add the destination module: **Slack > Create a message**, **Notion > Create a database item**, **Google Sheets > Add a row**, or an AI module for summaries. Map `title`, `articleUrl`, `published`, `markdown` and so on.
6. Run once to check the mapping, then turn the scenario on.

Make also has an official Apify app (**Run a task**, **Get dataset items**) if you prefer modules over raw HTTP.

## Zapier, Make or any webhook via Apify integrations

Here Apify does the scheduling and pushes an event when a run finishes.

1. Open your saved task, go to **Schedule**, and set hourly or daily.
2. Go to the task's **Integrations** tab.
3. For **Zapier**: add the Zapier integration (or in Zapier choose the **Apify** app, trigger **Finished Task Run**, and select your task). Add the step **Apify > Fetch Dataset Items** with the run's dataset ID, then your action (Slack, Gmail, Notion, Airtable...).
4. For a **generic webhook**: add **HTTP webhook**, event type **Run succeeded**, and your URL. Apify sends a POST with the run details; the default dataset ID is in `resource.defaultDatasetId`. Your receiver then calls `GET https://api.apify.com/v2/datasets/<defaultDatasetId>/items` with the token header.
5. Tip: runs with nothing new still succeed with 0 items, so make your next step skip empty datasets.

## LangChain

Install `pip install langchain-apify` (it pulls in `apify-client`) and set `APIFY_API_TOKEN` in the environment.

```python
from langchain_apify import ApifyWrapper
from langchain_core.documents import Document

apify = ApifyWrapper()
loader = apify.call_actor(
    actor_id="duongtuanvu1111~rss-to-markdown",
    run_input={"feeds": ["https://simonwillison.net"], "maxItemsPerFeed": 20, "onlyNew": False},
    dataset_mapping_function=lambda item: Document(
        page_content=item["markdown"] or "",
        metadata={"source": item["articleUrl"], "title": item["title"], "published": item["published"]},
    ),
)
docs = [d for d in loader.load() if d.page_content]
```

Then split with a text splitter (a Markdown header splitter works well on this output) and add to your vector store. Use `articleUrl` as the ID so re-runs do not create duplicates.

## LlamaIndex

Install `pip install llama-index-readers-apify` and set your token.

```python
import os
from llama_index.core import Document, VectorStoreIndex
from llama_index.readers.apify import ApifyActor

reader = ApifyActor(os.environ["APIFY_TOKEN"])
documents = reader.load_data(
    actor_id="duongtuanvu1111~rss-to-markdown",
    run_input={"feeds": ["https://jvns.ca/atom.xml"], "maxItemsPerFeed": 20, "onlyNew": False},
    dataset_mapping_function=lambda item: Document(
        text=item["markdown"] or "",
        doc_id=item["articleUrl"] or item["feedUrl"],
        metadata={"title": item["title"], "published": item["published"], "feed": item["feedTitle"]},
    ),
)
index = VectorStoreIndex.from_documents([d for d in documents if d.text])
```

## Plain apify-client (any framework)

If you do not want a framework loader, the client is enough. See [`examples/python_example.py`](examples/python_example.py) and [`examples/javascript_example.mjs`](examples/javascript_example.mjs). For a scheduled task, read its latest run:

```python
import os
from apify_client import ApifyClient

client = ApifyClient(os.environ["APIFY_TOKEN"])
run = client.task("<TASK_ID>").last_run(status="SUCCEEDED").get()
for item in client.dataset(run["defaultDatasetId"]).iterate_items():
    ...
```

## Google Sheets

Two ways, both keep the token out of the sheet.

**With n8n or Make.** Use the HTTP step from the sections above, then:

1. n8n: add a **Google Sheets** node, operation **Append row**, choose the spreadsheet and sheet, and map columns `published`, `feedTitle`, `title`, `articleUrl`, `wordCount`, `summary`. Skip `markdown` unless you need it, since a cell holds at most 50,000 characters.
2. Make: after the **Iterator**, add **Google Sheets > Add a row** with the same mapping.

**With an Apify integration.** In the task's **Integrations** tab, search for a Google Sheets integration (for example the Google Sheets export actor in the Apify Store), connect your Google account, choose the spreadsheet, and set it to append rows on **Run succeeded**. With `onlyNew` on, each scheduled run appends only new articles.

## Cost reminders

- $1.80 per 1,000 articles returned (lower on Silver and Gold plans). Articles skipped by `onlyNew` or `sinceDays` are free; a run with nothing new costs nothing.
- A feed that cannot be read gives one error row, charged like an article, so you notice dead feeds. Remove dead feeds from hourly schedules.
- Set **Max charge per run** in the run options to cap spend; the actor stops cleanly at the limit and articles it did not return stay unseen for the next run.
