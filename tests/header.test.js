import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read=path=>readFileSync(new URL(path,import.meta.url),'utf8');

test("GameVolt's account button is out of the way during a hole and there in the menu", () => {
  assert.match(read('../src/style.css'),/(^|\n)body:has\(#menu\.hidden\) #gv-user-widget\{visibility:hidden\}/);
  // The rule hangs on the menu's `hidden` class, which the page starts out with.
  assert.match(read('../index.html'),/id="menu" class="[^"]*\bhidden\b/);
});
