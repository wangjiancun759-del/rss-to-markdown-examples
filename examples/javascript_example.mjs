// Run RSS to Markdown with apify-client and print each article.
// npm install apify-client
// export APIFY_TOKEN=...
// node javascript_example.mjs
import { ApifyClient } from 'apify-client';

if (!process.env.APIFY_TOKEN) throw new Error('Set APIFY_TOKEN first');
const client = new ApifyClient({ token: process.env.APIFY_TOKEN });

const run = await client.actor('duongtuanvu1111~rss-to-markdown').call({
    feeds: ['https://jvns.ca/atom.xml', 'https://simonwillison.net'],
    maxItemsPerFeed: 5,
    onlyNew: false, // set true (the default) on scheduled runs to get only new posts
    fullText: true,
    sinceDays: 30,
});

const { items } = await client.dataset(run.defaultDatasetId).listItems();
for (const item of items) {
    if (item.status !== 'ok') {
        console.log(`ERROR ${item.feedUrl} ${item.articleUrl}: ${item.error}`);
        continue;
    }
    console.log(`# ${item.title} (${item.wordCount} words, ${item.published})`);
    console.log(item.articleUrl);
    console.log(item.markdown.slice(0, 300), '\n');
}
