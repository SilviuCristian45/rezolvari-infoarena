/* Worker clasic, pentru încărcarea asincronă a interpretorului Pyodide. */
const engineURL = 'https://cdn.jsdelivr.net/pyodide/v0.26.4/full/';
const outputLimit = 64 * 1024;
const cutoff = '\n[… ieșire trunchiată la 64 KiB …]';
let engine;
let running = false;

function capture() {
  const decoder = new TextDecoder();
  let bytes = 0;
  let output = '';
  let truncated = false;
  return {
    write(buffer) {
      const length = Math.min(buffer.length, outputLimit - bytes);
      output += decoder.decode(buffer.subarray(0, length), { stream: true });
      bytes += length;
      truncated ||= length < buffer.length;
      return buffer.length;
    },
    finish() { return output + decoder.decode() + (truncated ? cutoff : ''); }
  };
}

function readOutput(fs, path) {
  const result = fs.analyzePath(path, true);
  if (!result.exists || !fs.isFile(result.object.mode)) return null;
  const stream = fs.open(path, 'r');
  try {
    const bytes = new Uint8Array(outputLimit);
    const length = fs.read(stream, bytes, 0, bytes.length, 0);
    return new TextDecoder().decode(bytes.subarray(0, length))
      + (fs.stat(path).size > length ? cutoff : '');
  } finally { fs.close(stream); }
}

function removeDirectory(fs, path) {
  for (const name of fs.readdir(path)) {
    if (name === '.' || name === '..') continue;
    const entry = path + '/' + name;
    if (fs.isDir(fs.lstat(entry).mode)) removeDirectory(fs, entry);
    else fs.unlink(entry);
  }
  fs.rmdir(path);
}

async function start() {
  try {
    importScripts(engineURL + 'pyodide.js');
    engine = await loadPyodide({ indexURL: engineURL });
    await engine.loadPackage('sqlite3');
    self.postMessage({ type: 'ready' });
  } catch (issue) {
    self.postMessage({ type: 'failure', message: String(issue.message || issue) });
  }
}

async function execute({ id, slug, code, input }) {
  if (!engine || running || !Number.isSafeInteger(id) || id < 1 || !/^[a-z0-9][a-z0-9-]{0,119}$/.test(slug)) return;
  running = true;
  const fs = engine.FS;
  const workdir = '/rezolvari-run-' + id;
  const stdout = capture();
  const stderr = capture();
  let namespace;
  let fileOut = null;
  let error = '';
  const begin = performance.now();

  try {
    fs.mkdir(workdir);
    fs.chdir(workdir);
    const bytes = new TextEncoder().encode(input);
    fs.writeFile(slug + '.in', bytes);
    let stdin = bytes;
    engine.setStdin({ stdin: () => { const chunk = stdin; stdin = null; return chunk?.length ? chunk : undefined; } });
    engine.setStdout({ write: buffer => stdout.write(buffer) });
    engine.setStderr({ write: buffer => stderr.write(buffer) });
    namespace = engine.toPy(new Map([['__name__', '__main__'], ['__file__', workdir + '/' + slug + '.py']]));
    const result = await engine.runPythonAsync(code, { globals: namespace, filename: slug + '.py' });
    if (result instanceof engine.ffi.PyProxy) result.destroy();
  } catch (issue) {
    error = String(issue.message || issue).slice(0, outputLimit);
  }
  try {
    fileOut = readOutput(fs, workdir + '/' + slug + '.out');
  } catch (issue) {
    error += '\n' + String(issue.message || issue).slice(0, outputLimit);
  } finally {
    namespace?.destroy();
    fs.chdir('/');
    if (fs.analyzePath(workdir, true).exists) removeDirectory(fs, workdir);
  }

  running = false;
  self.postMessage({ type: 'result', id, fileOut, stdout: stdout.finish(), stderr: stderr.finish() + error,
    failed: Boolean(error), elapsedMs: performance.now() - begin });
}

const sqlProgram = `
import json
import math
import sqlite3
from itertools import islice

def statements(script):
    start = 0
    for index, character in enumerate(script):
        if character == ";":
            candidate = script[start:index + 1]
            if sqlite3.complete_statement(candidate):
                yield candidate
                start = index + 1
    if script[start:].strip():
        yield script[start:]

def display(value):
    if isinstance(value, bytes):
        return "0x" + value[:128].hex() + ("…" if len(value) > 128 else "")
    if isinstance(value, str) and len(value) > 256:
        return value[:256] + "…"
    if isinstance(value, int) and abs(value) > 9007199254740991:
        return str(value)
    if isinstance(value, float) and not math.isfinite(value):
        return str(value)
    return value

connection = sqlite3.connect(":memory:")
result = {"columns": [], "rows": [], "rowCount": 0, "affected": 0, "truncated": False, "error": None}
try:
    connection.setlimit(sqlite3.SQLITE_LIMIT_LENGTH, 4 * 1024 * 1024)
    connection.execute("PRAGMA foreign_keys=ON")
    connection.set_authorizer(lambda action, *_: sqlite3.SQLITE_DENY
                              if action in (sqlite3.SQLITE_ATTACH, sqlite3.SQLITE_DETACH)
                              else sqlite3.SQLITE_OK)
    connection.executescript(schema_sql)
    for statement in statements(query_sql):
        cursor = connection.execute(statement)
        if cursor.description:
            columns = [display(item[0]) for item in cursor.description[:40]]
            rows = [[display(value) for value in row[:40]] for row in islice(cursor, 200)]
            extra = sum(1 for _ in cursor)
            if cursor.rowcount < 0:
                result.update(columns=columns, rows=rows, rowCount=len(rows) + extra,
                              truncated=bool(extra or len(cursor.description) > 40))
        if cursor.rowcount > 0:
            result["affected"] += cursor.rowcount
        cursor.close()
except sqlite3.Error as error:
    result["error"] = str(error)[:4096]
finally:
    connection.close()

json.dumps(result, allow_nan=False)
`;

function executeSql({ id, schemaSql, querySql }) {
  if (!engine || running || !Number.isSafeInteger(id) || id < 1 ||
    typeof schemaSql !== 'string' || typeof querySql !== 'string' ||
    schemaSql.length > 65000 || querySql.length > 65000) return;
  running = true;
  const begin = performance.now();
  let context;
  try {
    context = engine.toPy(new Map([['schema_sql', schemaSql], ['query_sql', querySql]]));
    const result = JSON.parse(engine.runPython(sqlProgram, { globals: context }));
    self.postMessage({ ...result, type: 'result', id, elapsedMs: performance.now() - begin });
  } catch (issue) {
    self.postMessage({ type: 'failure', message: String(issue.message || issue).slice(0, outputLimit) });
  } finally {
    context?.destroy();
    running = false;
  }
}

self.onmessage = ({ data }) => {
  if (data?.type === 'run_sql') executeSql(data);
  else if (data?.type === 'run') execute(data).catch(issue => self.postMessage({
    type: 'failure', message: String(issue.message || issue).slice(0, outputLimit)
  }));
};
void start();
