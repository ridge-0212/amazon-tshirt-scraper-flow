import { flow, Message, Custom, JS, Global, Flow, Credential, AI } from '@robomotion/sdk';

flow.create('main', 'Amazon Tshirt Product Scraper', (f) => {
  f.node('a1b2c3', 'Core.Trigger.Inject', 'Start', {})
    .then('b2c3d4', 'Core.Programming.Function', 'Setup', {
      func: `
msg.query = msg.query || 'tshirt';
msg.pages = Number(msg.pages || 5);
msg.output_path = msg.output_path || (global.get('$Home$') + '/Downloads/amazon_tshirt_products.csv');
msg.search_url = 'https://www.amazon.com/s?k=' + encodeURIComponent(msg.query);
return msg;
`,
    })
    .then('c3d4e5', 'Core.Browser.Open', 'Open Browser', {
      optBrowser: Custom('chrome'),
      optMaximized: true,
      outBrowserId: Message('browser_id'),
    })
    .then('d4e5f6', 'Core.Browser.OpenLink', 'Open Amazon Search', {
      inBrowserId: Message('browser_id'),
      inUrl: Message('search_url'),
      outPageId: Message('page_id'),
      optStealthMode: true,
    })
    .then('e5f6a1', 'Core.Browser.RunScript', 'Scrape Search And Details', {
      inPageId: Message('page_id'),
      outResult: Message('scrape_json'),
      func: `
function cleanText(value) {
  return String(value || '').replace(/\\s+/g, ' ').trim();
}

function requestHtml(url) {
  var xhr = new XMLHttpRequest();
  xhr.open('GET', url, false);
  try {
    xhr.send(null);
    return { status: xhr.status, html: xhr.responseText || '' };
  } catch (err) {
    return { status: 0, html: '', error: err && err.name ? err.name : String(err) };
  }
}

function parseSearch(html, page) {
  var doc = new DOMParser().parseFromString(html, 'text/html');
  var cards = doc.querySelectorAll('div[data-component-type="s-search-result"]');
  var rows = [];
  for (var i = 0; i < cards.length; i++) {
    var card = cards[i];
    var asin = card.getAttribute('data-asin') || '';
    var link = card.querySelector('a[href*="/dp/"], a[href*="/gp/product/"]');
    var titleEl = card.querySelector('h2 span');
    var title = cleanText(titleEl ? titleEl.textContent : (link ? link.textContent : ''));
    if (!asin || !link || !title) continue;
    rows.push({
      asin: asin,
      search_page: page,
      search_position: i + 1,
      search_title: title,
      product_url: location.origin + '/dp/' + asin
    });
  }
  return rows;
}

function parseDetail(html) {
  var doc = new DOMParser().parseFromString(html, 'text/html');
  var bodyText = doc.body ? doc.body.innerText : '';
  var captcha = /Enter the characters you see below|Sorry, we just need to make sure/i.test(bodyText);
  var title = cleanText((doc.querySelector('#productTitle') || doc.querySelector('span#title') || {}).textContent);

  var description = [];
  var factRows = doc.querySelectorAll('#productFactsDesktopExpander .product-facts-detail, #topHighlight .product-facts-detail');
  for (var i = 0; i < factRows.length; i++) {
    var row = factRows[i];
    var key = cleanText((row.querySelector('.a-col-left') || {}).textContent);
    var val = cleanText((row.querySelector('.a-col-right') || {}).textContent);
    var fact = key && val ? key + ': ' + val : cleanText(row.textContent);
    if (fact && description.indexOf(fact) === -1) description.push(fact);
  }

  var bulletRows = doc.querySelectorAll('#feature-bullets li span.a-list-item, #featurebullets_feature_div li span.a-list-item');
  for (var j = 0; j < bulletRows.length; j++) {
    var bullet = cleanText(bulletRows[j].textContent);
    if (!bullet) continue;
    if (/make sure this fits|To calculate the overall star rating/i.test(bullet)) continue;
    if (description.indexOf(bullet) === -1) description.push(bullet);
  }

  var ratingText = cleanText((doc.querySelector('#acrPopover .a-icon-alt, span[data-hook="rating-out-of-text"], i.a-icon-star span.a-icon-alt') || {}).textContent);
  var ratingMatch = ratingText.match(/[0-9]+(?:\\.[0-9]+)?/);
  var reviewText = cleanText((doc.querySelector('#acrCustomerReviewText, [data-hook="total-review-count"]') || {}).textContent);
  var reviewMatch = reviewText.match(/[\\d,]+/);

  return {
    title: title,
    description_1: description[0] || '',
    description_2: description[1] || '',
    description_3: description[2] || '',
    description_4: description[3] || '',
    description_5: description[4] || '',
    rating: ratingMatch ? Number(ratingMatch[0]) : '',
    review_count: reviewMatch ? Number(reviewMatch[0].replace(/,/g, '')) : '',
    captcha: captcha
  };
}

var query = msg.query || 'tshirt';
var pages = Number(msg.pages || 5);
var all = [];
var seen = {};

for (var page = 1; page <= pages; page++) {
  var searchUrl = location.origin + '/s?k=' + encodeURIComponent(query) + '&page=' + page;
  var searchResponse = requestHtml(searchUrl);
  if (searchResponse.html) {
    var products = parseSearch(searchResponse.html, page);
    for (var p = 0; p < products.length; p++) {
      if (seen[products[p].asin]) continue;
      seen[products[p].asin] = true;
      all.push(products[p]);
    }
  }
}

var results = [];
for (var k = 0; k < all.length; k++) {
  var product = all[k];
  var detailResponse = requestHtml(product.product_url);
  var detail = detailResponse.html ? parseDetail(detailResponse.html) : {};
  results.push({
    asin: product.asin,
    search_page: product.search_page,
    search_position: product.search_position,
    search_title: product.search_title,
    product_url: product.product_url,
    title: detail.title || '',
    description_1: detail.description_1 || '',
    description_2: detail.description_2 || '',
    description_3: detail.description_3 || '',
    description_4: detail.description_4 || '',
    description_5: detail.description_5 || '',
    rating: detail.rating || '',
    review_count: detail.review_count || '',
    http_status: detailResponse.status || '',
    captcha: detail.captcha === true,
    error: detailResponse.error || ''
  });
}

return JSON.stringify({
  query: query,
  pages: pages,
  product_count: all.length,
  results: results
});
`,
    })
    .then('f6a1b2', 'Core.Programming.Function', 'Build CSV Table', {
      optTimeout: Custom('120'),
      func: `
var payload = JSON.parse(msg.scrape_json || '{}');
var rows = payload.results || [];
msg.summary = 'Scraped ' + rows.length + ' Amazon products for query "' + (payload.query || msg.query) + '" from ' + (payload.pages || msg.pages) + ' pages.';
msg.table = {
  columns: [
    'asin',
    'search_page',
    'search_position',
    'search_title',
    'product_url',
    'title',
    'description_1',
    'description_2',
    'description_3',
    'description_4',
    'description_5',
    'rating',
    'review_count',
    'http_status',
    'captcha',
    'error'
  ],
  rows: rows
};
return msg;
`,
    })
    .then('1a2b3c', 'Core.CSV.WriteCSV', 'Write CSV', {
      inFilePath: Message('output_path'),
      inTable: Message('table'),
      optHeaders: true,
      optEncoding: 'utf8',
      optSeparator: 'comma',
    })
    .then('2b3c4d', 'Core.Browser.Close', 'Close Browser', {
      inBrowserId: Message('browser_id'),
    })
    .then('3c4d5e', 'Core.Flow.Stop', 'Stop', {
      optReason: Message('summary'),
      optSuccess: 'success',
    });
}).start();
