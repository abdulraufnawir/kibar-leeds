// Read quoted CSV fields (including newlines) without uploading the member file.
export function memberNames(source) {
  const rows = [];
  let row = [],
    field = '',
    quoted = false;
  for (let i = 0; i <= source.length; i++) {
    const c = source[i] ?? '\n';
    if (c === '"') {
      if (quoted && source[i + 1] === '"') {
        field += '"';
        i++;
      } else quoted = !quoted;
    } else if (!quoted && (c === ',' || c === '\n' || c === '\r')) {
      row.push(field.trim());
      field = '';
      if (c !== ',') {
        if (row.some(Boolean)) rows.push(row);
        row = [];
      }
    } else field += c;
  }
  const headers = rows.shift() || [];
  const index = headers.findIndex((h) =>
    /^(?:(?:customer|member|full|display)[ _-]?)?name$|^nama( anggota)?$/i.test(h),
  );
  if (index < 0 || quoted) throw Error('header');
  return rows.map((row) => row[index]).filter(Boolean);
}
