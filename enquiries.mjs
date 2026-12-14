import { appendFile } from 'node:fs/promises';

const address = 'Plot No. 62, Saurabh Vihar, Near Peer Baba, Jaitpur, Badarpur, New Delhi 110044';
const mapQuery = encodeURIComponent('SPC Electrotech Pvt. Ltd., ' + address);
const inbox = 'spc@spcelectrotech.com';
const fields = [
  ['name', 'Name', 'text', 100, 'name', true],
  ['email', 'Email', 'email', 254, 'email', true],
  ['company', 'Company', 'text', 150, 'organization', false],
  ['phone', 'Phone', 'tel', 40, 'tel', false],
];
const escape = (value) => String(value ?? '').replace(/[&<>"']/g, (char) =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);

export function renderContact(products, values = {}, errors = {}, notice = '') {
  const input = (key, label, type, limit, autocomplete, required) =>
    '<div><label for="' + key + '">' + label + (required ? ' (required)' : '') + '</label>' +
    '<input id="' + key + '" name="' + key + '" type="' + type + '" autocomplete="' + autocomplete +
    '" maxlength="' + limit + '" value="' + escape(values[key]) + '"' + (required ? ' required' : '') +
    (errors[key] ? ' aria-invalid="true" aria-describedby="' + key + '-error"' : '') + '>' +
    (errors[key] ? '<small id="' + key + '-error">' + escape(errors[key]) + '</small>' : '') + '</div>';
  const options = products.map(({ title }) => '<option' +
    (title === values.product ? ' selected' : '') + '>' + escape(title) + '</option>').join('');
  const feedback = Object.keys(errors).length
    ? '<div class="feedback" role="alert"><strong>Enquiry could not be submitted.</strong><ul>' +
      Object.entries(errors).map(([key, message]) => '<li>' + (key === 'delivery' ? escape(message) :
        '<a href="#' + key + '">' + escape(message) + '</a>') + '</li>').join('') + '</ul></div>'
    : notice ? '<p class="feedback success" role="status">' + escape(notice) + '</p>' : '';
  return feedback + '<form id="enquiry" class="enquiry" method="post" action="/contact.html#form-result">' +
    '<div class="field-grid">' + fields.map((field) => input(...field)).join('') + '</div>' +
    '<label for="product">Equipment</label><select id="product" name="product"' +
    (errors.product ? ' aria-invalid="true" aria-describedby="product-error"' : '') +
    '><option value="">Select equipment</option>' + options + '</select>' +
    (errors.product ? '<small id="product-error">' + escape(errors.product) + '</small>' : '') +
    '<label for="requirements">Project requirements (required)</label>' +
    '<p id="requirements-hint">Include equipment type, ratings, location or timeline if available.</p>' +
    '<textarea id="requirements" name="requirements" rows="5" maxlength="3000" required aria-describedby="requirements-hint' +
    (errors.requirements ? ' requirements-error" aria-invalid="true' : '') + '">' +
    escape(values.requirements) + '</textarea>' +
    (errors.requirements ? '<small id="requirements-error">' + escape(errors.requirements) + '</small>' : '') +
    '<div hidden><label for="website">Leave blank</label><input id="website" name="website" tabindex="-1" autocomplete="off"></div>' +
    '<button class="button header-action" type="submit">Send enquiry</button></form>';
}

export const mapMarkup = '<iframe title="Google Maps address lookup for SPC Electrotech" ' +
  'loading="lazy" referrerpolicy="no-referrer" src="https://maps.google.com/maps?q=' + mapQuery +
  '&amp;output=embed"></iframe><a class="directions" href="https://www.google.com/maps/dir/?api=1&amp;destination=' +
  mapQuery + '">Get directions</a>';

export async function readEnquiry(request, products) {
  if (request.headers['content-type']?.split(';')[0].trim() !== 'application/x-www-form-urlencoded') {
    return { status: 415, errors: { delivery: 'Use the enquiry form to submit your request.' } };
  }
  const chunks = [];
  let size = 0;
  for await (const chunk of request.iterator({ destroyOnReturn: false })) {
    size += chunk.length;
    if (size > 16_384) {
      request.resume();
      return { status: 413, errors: { delivery: 'Your enquiry is too long. Shorten it and try again.' } };
    }
    chunks.push(chunk);
  }
  const params = new URLSearchParams(Buffer.concat(chunks).toString('utf8'));
  const values = {};
  const errors = {};
  for (const [key, label, , limit, , required] of [...fields,
    ['product', 'Equipment', '', 150, '', false], ['requirements', 'Project requirements', '', 3000, '', true]]) {
    const value = (params.get(key) ?? '').trim();
    values[key] = value.slice(0, limit);
    if (required && !value) errors[key] = label + ' is required.';
    else if (value.length > limit) errors[key] = label + ' must be ' + limit + ' characters or fewer.';
  }
  if (values.email && !errors.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email)) {
    errors.email = 'Enter a valid email address.';
  }
  if (values.product && !products.some(({ title }) => title === values.product)) {
    errors.product = 'Select equipment from the list.';
  }
  if (params.get('website')) errors.delivery = 'Please reload the page and try again.';
  return { values, errors };
}

export async function deliverEnquiry(values, live) {
  const token = process.env.RESEND_API_KEY;
  const from = process.env.SPC_FROM_EMAIL;
  if (token && from) {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from, to: [inbox], reply_to: values.email,
        subject: values.product ? 'Website enquiry: ' + values.product : 'Website project enquiry',
        text: Object.entries(values).filter(([, value]) => value)
          .map(([key, value]) => key + ': ' + value).join('\n'),
      }),
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) throw new Error('Email provider declined the request');
    return 'sent';
  }
  if (!live && process.env.SPC_PREVIEW_LOG) {
    await appendFile(process.env.SPC_PREVIEW_LOG, JSON.stringify({ time: new Date().toISOString(), ...values }) + '\n', { mode: 0o600 });
    return 'preview';
  }
  throw new Error('Enquiry delivery is unavailable');
}
