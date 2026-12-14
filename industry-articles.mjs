import { imageUrl } from './cms-store.mjs';
import { readFile } from 'node:fs/promises';

const articles = JSON.parse(await readFile(new URL('./industry-articles.json', import.meta.url), 'utf8'));
export const industryPages = new Map(articles.map(article => ['/industries/' + article.slug, article]));

const sectionLinks = [
  ['overview', 'Industry overview'],
  ['challenges', 'Electrical challenges'],
  ['solutions', 'SPC solutions'],
  ['related-products', 'Relevant products'],
  ['capabilities', 'Manufacturing capabilities'],
  ['faq', 'Frequently asked questions'],
];

export function industryBreadcrumbs(path, article) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://spcelectrotech.com/index.html' },
      { '@type': 'ListItem', position: 2, name: 'Industries', item: 'https://spcelectrotech.com/industries.html' },
      { '@type': 'ListItem', position: 3, name: article.name, item: 'https://spcelectrotech.com' + path },
    ],
  };
}

export function renderIndustryArticle(article, catalogue, escape, productCard) {
  const e = escape;
  const paragraphs = items => items.map(text => '<p>' + e(text) + '</p>').join('');
  const related = article.products.map(title => catalogue.find(product => product.title === title)).filter(Boolean);
  const icon = name => '<span class="equipment-icon" aria-hidden="true"><svg viewBox="0 0 64 64" focusable="false"><use href="/equipment-icons.svg#' + e(name) + '"></use></svg></span>';
  const challenges = article.challenges.map(([name, title, body]) => '<article class="card surface">' + icon(name) + '<h3>' + e(title) + '</h3><p>' + e(body) + '</p></article>').join('');
  const solutions = article.solutions.map(([title, body], index) => {
    const copy = '<div><h3>' + e(title) + '</h3><p>' + e(body) + '</p></div>';
    return index === 0
      ? '<div class="article-subsection article-solution-split"><img class="article-photo" src="' +
        e(imageUrl(article.solutionPhoto)) + '" alt="' + e(article.solutionAlt) + '" width="1024" height="512" loading="lazy">' + copy + '</div>'
      : '<div class="article-subsection">' + copy + '</div>';
  }).join('');
  const faqs = article.faqs.map(([question, answer]) => '<details class="article-faq"><summary>' + e(question) + '</summary><p>' + e(answer) + '</p></details>').join('');
  const toc = sectionLinks.map(([id, label]) => '<li><a href="#' + id + '">' + label + '</a></li>').join('');
  const productLinks = related.map(product => '<li><a href="/products.html?q=' + encodeURIComponent(product.title) + '#products">' + e(product.title) + '</a></li>').join('');
  return (
    '<section class="page-intro media-banner industry-article-hero"><img class="banner-image" src="' + e(imageUrl(article.hero)) + '" alt="" aria-hidden="true" fetchpriority="high">' +
    '<div class="wrap"><h1>' + e(article.h1) + '</h1><p>' + e(article.intro) + '</p><div class="actions"><a class="button header-action" href="/contact.html">Request a quote</a><a class="button outline article-hero-outline" href="#related-products">Explore products</a></div></div></section>' +
    '<nav class="wrap article-breadcrumb" aria-label="Breadcrumb"><ol><li><a href="/index.html">Home</a></li><li><a href="/industries.html">Industries</a></li><li aria-current="page">' + e(article.name) + '</li></ol></nav>' +
    '<section class="content article-shell"><div class="wrap article-layout"><article class="article-copy" aria-label="' + e(article.h1) + '">' +
    '<section id="overview" class="article-section"><h2>' + e(article.overviewHeading) + '</h2><div class="article-overview">' + paragraphs(article.overview) + '<img class="article-photo" src="' + e(imageUrl(article.overviewPhoto)) + '" alt="' + e(article.overviewAlt) + '" width="1024" height="512" loading="lazy"></div></section>' +
    '<section id="challenges" class="article-section"><h2>' + e(article.challengesHeading) + '</h2><div class="cards article-challenge-grid">' + challenges + '</div></section>' +
    '<section id="solutions" class="article-section"><h2>' + e(article.solutionsHeading) + '</h2>' + solutions + '<div class="article-applications surface"><h3>Industry applications</h3><p>' + e(article.sectors) + '</p></div></section>' +
    '<section id="related-products" class="article-section"><h2>Relevant electrical equipment</h2><p>Explore the SPC product range and enquire about equipment suited to your specifications.</p>' +
    (related.length ? '<div class="cards article-product-grid">' + related.map(productCard).join('') + '</div>' : '<p>Contact SPC to discuss the equipment your project requires.</p>') +
    '<a class="button light-outline" href="/products.html">Browse all products</a></section>' +
    '<section id="capabilities" class="article-section"><h2>Manufacturing capabilities</h2><div class="article-capability surface"><div><h3>Established in 1993</h3><p>SPC Electrotech designs, manufactures and supplies custom low-tension electrical panels. Its published facility profile describes fabrication, busbar processing, powder coating, assembly, wiring and testing facilities in New Delhi. Request project-specific specifications and test documentation before approval.</p><a href="/company.html">Explore company profile</a><a href="/company.html#certificates">Review historical certification documentation</a></div><img class="article-photo" src="/hero-company.webp" alt="Illustrative engineers inspecting switchboards in a workshop" loading="lazy"></div></section>' +
    '<section id="faq" class="article-section"><h2>Frequently asked questions</h2><div class="article-faq-list">' + faqs + '</div></section>' +
    '</article><aside class="article-sidebar" aria-label="Article navigation and enquiries"><div class="article-sidebar-inner">' +
    '<div class="surface article-side-card"><strong>On this page</strong><nav aria-label="Article contents"><ul>' + toc + '</ul></nav></div>' +
    '<div class="surface article-side-card"><strong>Related products</strong><ul>' + productLinks + '</ul></div>' +
    '<div class="article-side-cta"><h2>Discuss your project</h2><p>Share your panel schedule or electrical drawings.</p><a class="button" href="/contact.html">Request a quote</a><a class="article-phone" href="tel:+919971771999">+91 99717 71999</a></div></div></aside></div></section>' +
    '<section class="content cta-section"><div class="wrap upgrade-layout"><div class="cta-panel"><div><h2>' + e(article.ctaTitle) + '</h2><p>' + e(article.ctaText) + '</p></div><a class="button" href="/contact.html">Discuss your project</a></div><div class="upgrade-photo"><img src="/upgrade-panel.webp" width="1024" height="512" loading="lazy" alt="Illustrative engineer reviewing electrical drawings"></div></div></section>'
  );
}

