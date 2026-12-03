export function emptyExtractionMessage({ unsupported } = {}) {
  if (unsupported) {
    return "I opened the file, but it does not look like a tax or financial document. This is expected for a storage test or an unrelated file. To try AI extraction, upload paperwork such as a salary certificate, bank statement, withholding tax certificate, invoice, or FBR notice.";
  }

  return "I opened the file, but could not find clear tax or financial values to extract. Check that the document contains readable text, figures, or dates, then try a clearer copy. Scanned PDFs need to be uploaded as page images.";
}
