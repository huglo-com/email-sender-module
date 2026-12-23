/**
 * Parse .env files with support for double-quoted multiline values (Option A PEM).
 */

export function parseK8sEnvFile(content) {
  const entries = parseK8sEnvEntries(content);
  return Object.fromEntries(entries.map(({ key, value }) => [key, value]));
}

/** @returns {{ key: string, value: string }[]} */
export function parseK8sEnvEntries(content) {
  const result = [];
  const lines = content.split(/\r?\n/);
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();
    if (trimmed === "" || trimmed.startsWith("#")) {
      i++;
      continue;
    }

    const eq = line.indexOf("=");
    if (eq === -1) {
      throw new Error(`Invalid env file at line ${i + 1}: expected KEY=value`);
    }

    const key = line.slice(0, eq).trim();
    if (!/^[A-Z][A-Z0-9_]*$/.test(key)) {
      throw new Error(`Invalid env key at line ${i + 1}: ${key}`);
    }

    let rest = line.slice(eq + 1);
    let value;
    if (rest.startsWith('"')) {
      rest = rest.slice(1);
      if (rest.endsWith('"') && rest.length >= 1) {
        value = rest.slice(0, -1);
        i++;
      } else {
        const parts = [rest];
        i++;
        while (i < lines.length) {
          const next = lines[i];
          if (next.endsWith('"')) {
            parts.push(next.slice(0, -1));
            value = parts.join("\n");
            i++;
            break;
          }
          parts.push(next);
          i++;
        }
        if (value === undefined) {
          throw new Error(`Unclosed double quote for ${key}`);
        }
      }
    } else {
      value = rest.trim();
      i++;
    }

    result.push({ key, value });
  }

  return result;
}
