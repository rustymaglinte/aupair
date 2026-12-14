/**
 * Structured data (schema.org JSON-LD) for search engines. `<` is escaped so text
 * in the data can never close the script tag.
 */
const JsonLd = ({ data }) => (
  <script
    type="application/ld+json"
    dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, '\\u003c') }}
  />
);

export default JsonLd;
