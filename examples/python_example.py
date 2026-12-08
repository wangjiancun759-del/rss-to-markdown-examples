"""Run RSS to Markdown with apify-client and print each article.

pip install apify-client
export APIFY_TOKEN=...
python python_example.py
"""
import os

from apify_client import ApifyClient

client = ApifyClient(os.environ["APIFY_TOKEN"])

run = client.actor("duongtuanvu1111~rss-to-markdown").call(run_input={
    "feeds": ["https://jvns.ca/atom.xml", "https://simonwillison.net"],
    "maxItemsPerFeed": 5,
    "onlyNew": False,  # set True (the default) on scheduled runs to get only new posts
    "fullText": True,
    "sinceDays": 30,
})

for item in client.dataset(run["defaultDatasetId"]).iterate_items():
    if item["status"] != "ok":
        print(f"ERROR {item['feedUrl']} {item['articleUrl']}: {item['error']}")
        continue
    print(f"# {item['title']} ({item['wordCount']} words, {item['published']})")
    print(item["articleUrl"])
    print(item["markdown"][:300], "\n")
