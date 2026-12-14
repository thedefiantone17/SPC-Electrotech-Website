import { handleAdmin } from './cms-admin.mjs';
import { publicRows, rowByPath, pathFor, imageUrl } from './cms-store.mjs';
import { resourceRoutes, renderResources, renderResource, latestResources } from './cms-public.mjs';
import { industryBreadcrumbs, renderIndustryArticle } from './industry-articles.mjs';
import { deliverEnquiry, mapMarkup, readEnquiry, renderContact } from './enquiries.mjs';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';

const files = {
  template: new URL('./homepage.html', import.meta.url),
  catalogue: new URL('./catalogue.json', import.meta.url),
};
const template = await readFile(files.template, 'utf8');
const publicImages = new Map(await Promise.all([
  ['favicon.webp', 'image/webp'],
  ['certificate-iso.png', 'image/png'],
  ['certificate-marks.png', 'image/png'],
  ['industry-stock.webp', 'image/webp'],
  ['practice-stock.webp', 'image/webp'],
  ['hero-switchgear.webp', 'image/webp'],
  ['hero-contact.webp', 'image/webp'],
  ['hero-industry.webp', 'image/webp'],
  ['industry-industrial.webp', 'image/webp'],
  ['industry-buildings.webp', 'image/webp'],
  ['industry-institutions.webp', 'image/webp'],
  ['solution-industrial.webp', 'image/webp'],
  ['solution-buildings.webp', 'image/webp'],
  ['solution-institutions.webp', 'image/webp'],
  ['hero-company.webp', 'image/webp'],
  ['upgrade-panel.webp', 'image/webp'],
  ['equipment-icons.svg', 'image/svg+xml'],
].map(async ([name, type]) => ['/' + name, {
  type, bytes: await readFile(new URL('./' + name, import.meta.url)),
}])));
const live = process.env.SPC_LIVE === '1';
const escape = (value) => String(value).replace(/[&<>"']/g, (char) =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const pages = new Map([
  ['/index.html', ['home', 'Home', 'Custom LT Switchboards & Control Panels', 'Custom low-tension switchboards and control gear from SPC Electrotech in New Delhi.']],
  ['/products.html', ['products', 'Products', 'Products', 'Explore SPC motor control, instrumentation, AMF, distribution and bus duct equipment. Review published PCC specifications and request a project quote.']],
  ['/industries.html', ['industries', 'Industries', 'Industries Served', 'Explore industries served by SPC Electrotech.']],
  ['/company.html', ['company', 'Company', 'About SPC Electrotech', 'Learn about SPC Electrotech, established in 1993, its New Delhi manufacturing facilities and historical quality documentation.']],
  ['/contact.html', ['contact', 'Contact', 'Contact SPC Electrotech', 'Contact SPC in New Delhi for technical and commercial enquiries.']],
]);
const sections = new Map(await Promise.all([...pages.values()].map(async ([page]) =>
  [page, await readFile(new URL('./' + page + '.partial.html', import.meta.url), 'utf8')])));

function renderPage(path, catalogue = '', options = {}) {
  const row = options.row || rowByPath(path);
  const article = row?.kind === 'industry' ? row.data : null;
  const resource = row && row.kind !== 'industry' ? renderResource(row, catalogue, productCard) : resourceRoutes.includes(path) ? renderResources(path,options.params||new URLSearchParams()) : null;
  const [page, , title, description] = article ? [null,null,article.title,article.description] : resource ? [null,null,resource.title,resource.description] : pages.get(path);
  const navEntries=[...pages].map(([href,[,label]])=>[href,label]);
  navEntries.splice(4,0,['/resources','Resources']);
  const nav=navEntries.map(([href,label])=>'<a href="'+href+'"'+(href===path?' aria-current="page"':article&&href==='/industries.html'||resource&&href==='/resources'?' aria-current="location"':'')+'>'+label+'</a>').join('');
  const schema=article?industryBreadcrumbs(path,article):resource?.schema;
  const head=live&&!options.preview?'<link rel="canonical" href="https://spcelectrotech.com'+path+'">'+(schema?'<script type="application/ld+json">'+JSON.stringify(schema).replaceAll('<','\\u003c')+'</script>':''):'<meta name="robots" content="noindex,nofollow">';
  let body=article?renderIndustryArticle(article,catalogue,escape,productCard):resource?resource.body:sections.get(page).replace(/\{\{(CATALOGUE|FORM|MAP|RESOURCES)\}\}/g,(_,slot)=>slot==='MAP'?mapMarkup:slot==='RESOURCES'?latestResources():catalogue);
  if(options.preview)body='<div class="wrap" role="status"><p><strong>Private draft preview</strong> · <a href="/admin/edit?id='+row.id+'">Return to editor</a></p></div>'+body;
  const values={TITLE:escape(title+' | SPC Electrotech'),DESCRIPTION:escape(description),NAV:nav,HEAD:head,BODY:body};
  return template.replace(/\{\{(TITLE|DESCRIPTION|NAV|HEAD|BODY)\}\}/g,(_,key)=>values[key]);
}
function respond(response, status, body, type = 'text/html') {
  response.writeHead(status, {
    'Content-Type': type + '; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  });
  response.end(body);
}

function matches(product, query, category) {
  const searchable = [product.title, product.description, product.category].join(' ').toLowerCase();
  return (!category || product.category === category) &&
    query.toLowerCase().split(/\s+/).every((term) => searchable.includes(term));
}

const equipmentIcons = new Map([
  ['MCC & PCC panels', 'mcc'],
  ['Instrumentation panels', 'instrumentation'],
  ['AMF & synchronizing panels', 'amf'],
  ['Power process panels', 'process'],
  ['Distribution & isolator panels', 'distribution'],
  ['Bus ducts & rising mains', 'bus'],
]);

function productCard(product) {
  const title = escape(product.title);
  const icon = equipmentIcons.get(product.title) || 'custom';
  return '<article class="card surface"><span class="equipment-icon" aria-hidden="true">' +
    '<svg viewBox="0 0 64 64" focusable="false"><use href="/equipment-icons.svg#' + icon +
    '"></use></svg></span><h3>' + title + '</h3><p>' +
    escape(product.description) + '</p><a href="' + "/contact.html?product=" + encodeURIComponent(product.title) +
    '" aria-label="Enquire about ' + title + '">Enquire about this product</a></article>';
}

function renderCatalogue(results, query, category) {
  const count = results.length + (results.length === 1 ? ' product' : ' products');
  const controls = '<div class="catalogue-summary"><p class="results">' + count + '</p>' +
    (query || category ? '<a class="clear" href="/products.html#products">View all products</a>' : '') +
    '</div>';
  const cards = results.length ? '<div class="cards">' + results.map(productCard).join('') + '</div>' :
    '<p>No matching equipment. Try a broader term or <a href="/contact.html">contact SPC</a> about a custom requirement.</p>';
  return controls + cards;
}

const server = createServer(async (request, response) => {
  try {
    const url = new URL(request.url || '/', 'http://localhost');
    const endpoint = url.pathname === '/' ? '/index.html' : url.pathname;
    if(await handleAdmin(request,response,url,{preview:async row=>renderPage(pathFor(row),JSON.parse(await readFile(files.catalogue,'utf8')),{row,preview:true})}))return;
    if (request.method !== 'GET' && !(endpoint === '/contact.html' && request.method === 'POST')) {
      response.setHeader('Allow', endpoint === '/contact.html' ? 'GET, POST' : 'GET');
      respond(response, 405, 'Method not allowed.', 'text/plain');
      return;
    }
    if (publicImages.has(endpoint)) {
      const { type, bytes } = publicImages.get(endpoint);
      response.writeHead(200, {
        'Content-Type': type,
        'Content-Length': bytes.length,
        'Cache-Control': 'no-cache',
        'X-Content-Type-Options': 'nosniff',
      });
      response.end(bytes);
      return;
    }
    if (endpoint === '/robots.txt') {
      respond(response, 200, live
        ? 'User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /media/\nSitemap: https://spcelectrotech.com/sitemap.xml\n'
        : 'User-agent: *\nDisallow: /\n', 'text/plain');
      return;
    }
    if (endpoint === '/sitemap.xml' && live) {
      const paths = [...pages.keys(), ...resourceRoutes, ...publicRows().map(pathFor)];
      const xml = '<?xml version="1.0" encoding="UTF-8"?>' +
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
        paths.map(path => '<url><loc>https://spcelectrotech.com' + path + '</loc></url>').join('') +
        '</urlset>';
      respond(response, 200, xml, 'application/xml');
      return;
    }
    if (rowByPath(endpoint) || resourceRoutes.includes(endpoint)) {
      const catalogue = JSON.parse(await readFile(files.catalogue, 'utf8'));
      respond(response, 200, renderPage(endpoint, catalogue, {params:url.searchParams}));
      return;
    }
    if (!pages.has(endpoint) && endpoint !== '/api/products') {
      respond(response, 404, 'Page not found.', 'text/plain');
      return;
    }
    if (endpoint === '/index.html' && (url.searchParams.has('q') || url.searchParams.has('category'))) {
      response.writeHead(302, { Location: '/products.html' + url.search });
      response.end();
      return;
    }
    if (endpoint === '/contact.html') {
      const products = JSON.parse(await readFile(files.catalogue, 'utf8'));
      if (request.method === 'GET') {
        const product = url.searchParams.get('product');
        const values = products.some(({ title }) => title === product) ? { product } : {};
        respond(response, 200, renderPage(endpoint, renderContact(products, values)));
        return;
      }
      if (request.headers['sec-fetch-site'] === 'cross-site') {
        respond(response, 403, 'Open the contact page to send an enquiry.', 'text/plain');
        return;
      }
      const { status, values, errors } = await readEnquiry(request, products);
      if (Object.keys(errors).length) {
        respond(response, status || 422, renderPage(endpoint, renderContact(products, values, errors)));
        return;
      }
      try {
        const result = await deliverEnquiry(values, live);
        const notice = result === 'sent' ? 'Your enquiry was accepted for email delivery.' :
          'Preview enquiry recorded. No email was sent.';
        respond(response, 200, renderPage(endpoint, renderContact(products, {}, {}, notice)));
      } catch {
        respond(response, 503, renderPage(endpoint, renderContact(products, values, {
          delivery: 'Email delivery is unavailable. Try again or use the phone or email shown on this page.',
        })));
      }
      return;
    }
    if (endpoint !== '/products.html' && endpoint !== '/api/products') {
      respond(response, 200, renderPage(endpoint));
      return;
    }
    const products = JSON.parse(await readFile(files.catalogue, 'utf8'));
    const query = (url.searchParams.get('q') || '').trim().slice(0, 100);
    const category = (url.searchParams.get('category') || '').slice(0, 100);
    if (category && !products.some((product) => product.category === category)) {
      respond(response, 400, 'Unknown category. Return to /products.html to reset filters.', 'text/plain');
      return;
    }
    const results = products.filter((product) => matches(product, query, category));
    if (endpoint === '/api/products') {
      respond(response, 200, JSON.stringify(results), 'application/json');
      return;
    }
    respond(response, 200, renderPage(endpoint, renderCatalogue(results, query, category)));
  } catch (error) {
    console.error('Could not serve SPC homepage:', error.message);
    respond(response, 503, 'The catalogue is temporarily unavailable. Please call +91 99717 71999.', 'text/plain');
  }
});

server.listen(Number(process.env.PORT || 4173), process.env.HOST || '127.0.0.1', () => {
  const { address, port } = server.address();
  console.log('SPC homepage available at http://' + address + ':' + port + '/index.html');
});
