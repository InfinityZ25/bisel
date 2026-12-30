/* What a server draws, without a browser: what comes out, what's left alone, and what nobody can slip in. */
import { draw, drawing, drawStream, drawResponse } from "@bisel/elements/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

/** What's drawn, less the classes, which are other ones with each build. */
const plain = (html: string) => html.replace(/ class="[^"]*"/g, "");
const problems: string[] = [];
const quiet = { onProblem: ({ tag, message }: { tag: string; message: string }) => void problems.push(`${tag}: ${message}`) };
beforeEach(() => void problems.splice(0));

describe("draw", () => {
  it("leaves what isn't an element as it was, to the letter", () => {
    const page = `<!DOCTYPE html>\n<HTML lang=en><head><title><bisel-button></title><script>const a = "<bisel-button>x</bisel-button>";</script><style>a>b{}</style></head>\n<body class='a "b"'><!-- <bisel-button>x</bisel-button> --><p>1 < 2 &amp; 3<br/><img src=a.png alt="a > b"></p><textarea><bisel-card></textarea><template><bisel-button>x</bisel-button></template></body></HTML>`;
    expect(draw(page)).toBe(page);
    const odd = "<p><bisel-nothing a=1>x</bisel-nothing><bisel-part slot=footer>x</bisel-part> <3 </p";
    expect(draw(odd)).toBe(odd);
  });

  it("draws the element, with what it had in the element itself", () => {
    expect(plain(draw(`<i>a</i><bisel-button variant=primary>New quote &amp; more</bisel-button>!`))).toBe(`<i>a</i><bisel-button variant=primary data-bisel="New quote &amp; more"><button type="button"><span>New quote &amp; more</span></button></bisel-button>!`);
    // Text is kept as it was written, though it's drawn without what's round it.
    expect(plain(draw("<bisel-badge>\n  Late\n</bisel-badge>"))).toBe('<bisel-badge data-bisel="\n  Late\n"><span><span>Late</span></span></bisel-badge>');
  });

  it("gives what can only be said once to what's drawn", () => {
    expect(plain(draw(`<bisel-button title='Say "hi"' aria-label=Hi id=a data-x=1>x</bisel-button>`))).toBe(`<bisel-button id=a data-x=1 data-bisel-took="{&quot;title&quot;:&quot;Say \\&quot;hi\\&quot;&quot;,&quot;aria-label&quot;:&quot;Hi&quot;}" data-bisel="x"><button type="button" title="Say &quot;hi&quot;" aria-label="Hi"><span>x</span></button></bisel-button>`);
  });

  it("puts a field and its input together, and a label with what it's for", () => {
    const field = draw(`<bisel-field label="Email" hint="Where the quote goes"><div><bisel-input name="email"></bisel-input></div></bisel-field>`);
    const id = field.match(/<label id="[^"]+" for="([^"]+)"/)![1];
    expect(field).toMatch(new RegExp(`<input name="email" id="${id}" aria-describedby="${id}-hint"`));
    expect(field).toContain(`id="${id}-hint"`);
    const label = draw(`<label class=a for="who">Who</label><bisel-input id="who"></bisel-input><label for="other">x</label>`);
    expect(label).toMatch(/^<label class=a for="who-control">Who<\/label><bisel-input id="who" data-bisel=""><input id="who-control"/);
    expect(label).toContain(`<label for="other">`);
  });

  it("keeps the children in one place, in their order, and their parts empty among them", () => {
    const card = plain(draw(`<bisel-card title="A"><!--a--><bisel-part slot="footer"><i>1</i></bisel-part>\n<p>2</p></bisel-card>`));
    expect(card).toContain(`<bisel-slot data-bisel-of="0"><!--a--><bisel-part slot="footer"></bisel-part>\n<p>2</p></bisel-slot>`);
    expect(card).toContain(`<footer><bisel-slot data-bisel-of="1" name="footer"><i>1</i></bisel-slot></footer>`);
    // Not drawn as they are, they're in a template, as they were written.
    const menu = draw(`<bisel-menu label="More"><bisel-menu-item title="a">One</bisel-menu-item></bisel-menu>`);
    expect(menu).toMatch(/<template data-bisel-of="0"><bisel-menu-item title="a">One<\/bisel-menu-item><\/template><\/bisel-menu>$/);
    expect(plain(draw(`<bisel-button><bisel-part slot="icon"><svg/></bisel-part>New</bisel-button>`))).toBe(`<bisel-button data-bisel=""><button type="button"><bisel-slot data-bisel-of="1" name="icon"><svg/></bisel-slot><span>New</span></button><template data-bisel-of="0"><bisel-part slot="icon"></bisel-part>New</template></bisel-button>`);
  });

  it("reads rows and columns from JSON, and a word as a word", () => {
    const columns = `[{"id":"name","header":"Name"}]`;
    const table = draw(`<bisel-table label="Quotes" columns='${columns}' rows="[{&quot;id&quot;:1,&quot;name&quot;:&quot;&lt;b>Oak&lt;/b>&quot;}]"><bisel-part slot="cell:name:1"><b>Oak</b></bisel-part></bisel-table>`);
    expect(table).toContain(`<bisel-slot data-bisel-of="1" name="cell:name:1"><b>Oak</b></bisel-slot></span></td>`);
    expect(draw(`<bisel-tabs value="b" label="x" items='[{"value":"a","label":"A"},{"value":"b","label":"B"}]'></bisel-tabs>`)).toMatch(/aria-selected="true"[^>]*>(?:<[^>]+>)*B</);
  });

  it("leaves one without its data for a script to give it, and says nothing of what a framework wrote for it", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const table = `<bisel-table label="Quotes" rows="[object Object]"></bisel-table>`;
    expect(draw(table, quiet)).toBe(table);
    expect(warn).not.toHaveBeenCalled();
    expect(draw(`<bisel-table label="Quotes" columns="[1," rows="[]"></bisel-table>`)).not.toContain("data-bisel");
    expect(warn).toHaveBeenCalledWith(expect.stringContaining(`"columns" isn't JSON`));
    warn.mockRestore();
  });

  it("has the choice that was made in a list", () => {
    expect(draw(`<bisel-select value="b"><option value="a" selected>A</option><option>b</option></bisel-select>`)).toMatch(/<select[^>]*><option value="a">A<\/option><option selected>b<\/option><\/select>/);
  });

  it("is the same each time, and drawn again stays as it is", () => {
    const page = `<bisel-field label="A"><bisel-input></bisel-input></bisel-field><bisel-dialog title="T"><bisel-button>x</bisel-button></bisel-dialog>`;
    expect(draw(page)).toBe(draw(page));
    expect(draw(draw(page))).toBe(draw(page));
    expect(draw(page, { ids: "a-" })).toContain('for="a-0"');
  });

  it("closes one that's written in one tag", () => {
    expect(plain(draw(`<bisel-input name="b" /><p>x</p>`))).toBe(`<bisel-input name="b" data-bisel=""><input name="b"/></bisel-input><p>x</p>`);
  });
});

describe("what HTML can't have", () => {
  it("leaves one in a paragraph that its markup would end", () => {
    const page = `<p>By <bisel-menu label="Date"></bisel-menu></p>`;
    expect(draw(page, quiet)).toBe(page);
    expect(problems).toEqual([expect.stringMatching(/^bisel-menu: It's in a <p>/)]);
    // A button is in one all the same, and past a button it's nobody's paragraph.
    expect(draw(`<p><bisel-button>x</bisel-button></p>`, quiet)).toContain("data-bisel");
  });
  it("leaves a button that has one in it", () => {
    expect(draw(`<bisel-button><button>x</button></bisel-button>`, quiet)).toBe(`<bisel-button><button>x</button></bisel-button>`);
    expect(problems).toEqual([expect.stringContaining("a <button> in a <button>")]);
  });
  it("leaves one that isn't closed, or not where it could be, and draws what's in it", () => {
    expect(draw(`<div><bisel-card></div>`)).toBe(`<div><bisel-card></div>`);
    expect(draw(`<div><bisel-card><bisel-button>x</bisel-button></div>`)).toMatch(/^<div><bisel-card><bisel-button data-bisel="x">.*<\/div>$/);
    expect(draw(`<bisel-card><div></bisel-card>`)).toBe(`<bisel-card><div></bisel-card>`);
    // Nor does an end that ends nothing get out of one that isn't drawn.
    expect(plain(draw(`<bisel-card><bisel-table label="x"></section></bisel-table></bisel-card>`, quiet))).toContain(`<bisel-slot data-bisel-of="0"><bisel-table label="x"></bisel-table></bisel-slot>`);
    expect(draw(`<bisel-card><bisel-part slot="footer"><i></bisel-part></bisel-card>`)).toBe(`<bisel-card><bisel-part slot="footer"><i></bisel-part></bisel-card>`);
  });
});

describe("nobody slips anything in", () => {
  /** The tags of a page and what they say, as a browser would have them. Text and quotes are past by then. */
  const tags = (html: string) => [...html.matchAll(/<(?:!--[^]*?-->|\/?([a-z][\w-]*)((?:\s+[^\s=>]+(?:="[^"]*"|='[^']*'|=[^\s>]*)?)*)\s*\/?>)/gi)].map(([, name, said]) => [name, said ?? ""]);
  const evil = [`"><script>alert(1)</script>`, `'><img src=x onerror=alert(1)>`, `</bisel-button><script>alert(1)</script>`, `<!--0--><!--1-->`, `$&$1$\``, `{"__html":"<script>alert(1)</script>"}`, `</template></bisel-slot><script>alert(1)</script>`, `\u0000<script>alert(1)</script>`, `" onmouseover="alert(1)`, `&quot;&gt;&lt;script&gt;`];
  const quoted = (text: string) => text.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
  for (const text of evil) it(JSON.stringify(text), () => {
    const said = quoted(text);
    const json = quoted(JSON.stringify([{ id: text, value: text, label: text, header: text, type: "script", props: { dangerouslySetInnerHTML: { __html: "<script>alert(1)</script>" } }, constructor: null }]));
    const page = draw(`<bisel-button title="${said}" variant="${said}" class="${said}" style="${said}" name="${said}" x-y="${said}">${said}</bisel-button>
<bisel-card title="${said}" description="${said}"><b>${said}</b><bisel-part slot="${said}">${said}<i></i></bisel-part><bisel-part slot="footer">${said}</bisel-part></bisel-card>
<bisel-dialog title="${said}">${said}</bisel-dialog>
<bisel-tabs label="${said}" value="${said}" items="${json}"></bisel-tabs>
<bisel-table label="${said}" columns="${json}" rows="${json}"><bisel-part slot="cell:${said}:${said}">${said}<i></i></bisel-part></bisel-table>
<bisel-select value="${said}" placeholder="${said}"><option value="${said}">${said}</option></bisel-select>`, quiet);
    expect(page).toContain("data-bisel");
    for (const [name, attributes] of tags(page)) {
      expect(name).not.toMatch(/^(?:script|img)$/i);
      expect(attributes.replace(/"[^"]*"/g, '""')).not.toMatch(/\son|alert/i);
    }
  });

  it("hands nothing on that runs, and says what a page says of a click once", () => {
    expect(draw(`<bisel-button onclick="save()">x</bisel-button>`).match(/save\(\)/g)).toHaveLength(1);
    expect(draw(`<bisel-button dangerouslysetinnerhtml="x" innerhtml="<b>">x</bisel-button>`)).not.toMatch(/<b>[^"]*<\/button>/);
  });
  it("lets an end that ends nothing in the page end nothing that's drawn either", () => {
    expect(plain(draw(`<bisel-card title="A"><b>1</b></section></bisel-slot><i>2</i></bisel-card>`))).toContain(`<b>1</b><i>2</i></bisel-slot></div></section>`);
  });
});

describe("in pieces", () => {
  const page = `<!doctype html><title>a</title><p title="a > b">Hi &amp; bye</p><!-- <bisel-button> --><bisel-card title="A"><bisel-field label="B"><bisel-input value="é"></bisel-input></bisel-field><bisel-part slot="footer"><bisel-button>Go</bisel-button></bisel-part></bisel-card><script>"<bisel-button>"</script><bisel-button>Last</bisel-button> end`;
  it("is the same wherever it's cut", () => {
    const whole = draw(page);
    for (let at = 1; at < page.length; at++) {
      const pieces = drawing();
      expect(pieces.add(page.slice(0, at)) + pieces.add(page.slice(at)) + pieces.end()).toBe(whole);
    }
    const letters = drawing();
    expect([...page].map((each) => letters.add(each)).join("") + letters.end()).toBe(whole);
  });
  it("connects labels and controls whichever comes first, across every cut", () => {
    const label = '<label for="who">Who</label>';
    const input = '<bisel-input id="who"></bisel-input>';
    for (const page of [label + input, input + label, `<bisel-card>${label}</bisel-card>${input}`]) {
      const whole = draw(page);
      expect(whole).toContain('for="who-control"');
      expect(whole).toContain('<input id="who-control"');
      for (let at = 1; at < page.length; at++) {
        const pieces = drawing();
        expect(pieces.add(page.slice(0, at)) + pieces.add(page.slice(at)) + pieces.end()).toBe(whole);
      }
    }
  });
  it("keeps the order of several labels when their controls arrive in reverse", () => {
    const labels = '<label for="a">First</label><label for="b">Second</label>';
    const inputs = '<bisel-input id="b"></bisel-input><bisel-input id="a"></bisel-input>';
    const pieces = drawing();
    const html = labels + inputs;
    expect([...html].map((letter) => pieces.add(letter)).join("")).toBe(draw(html));
    expect(pieces.end()).toBe("");
  });
  it("streams up to an unresolved label and releases native and missing targets unchanged", () => {
    const pieces = drawing();
    const label = '<label for="name">Name</label>';
    expect(pieces.add("<main>" + label)).toBe("<main>");
    expect(pieces.add('<input id="name">')).toBe(label + '<input id="name">');
    const missing = '<label for="later">Later</label>';
    expect(pieces.add(missing) + pieces.end("</main>")).toBe(missing + "</main>");
  });
  it("sends on what's ready at once", () => {
    const pieces = drawing();
    expect(pieces.add("<main><h1>Quotes</h1><bisel-ca")).toBe("<main><h1>Quotes</h1>");
    expect(pieces.add(`rd title="A"><p>x`)).toBe("");
    expect(pieces.add("</p></bisel-card><p>y")).toMatch(/^<bisel-card data-bisel-took.*<\/bisel-card><p>y$/);
    expect(pieces.end("</p></main>")).toBe("</p></main>");
  });
  it("counts its ids apart from a page that's drawn between two pieces", () => {
    const [one, other] = [drawing(), drawing()];
    const field = `<bisel-field label="A"><bisel-input></bisel-input></bisel-field>`;
    const [a, b, c] = [one.add(field), other.add(field), one.add(field)];
    expect(a).toBe(b);
    expect(c).not.toBe(a);
  });
  it("draws an answer that's a page, and no other", async () => {
    const encoder = new TextEncoder();
    const bytes = encoder.encode(page);
    // Cut in the middle of a letter too.
    const body = new ReadableStream({ start(out) { for (let at = 0; at < bytes.length; at += 7) out.enqueue(bytes.slice(at, at + 7)); out.close(); } });
    const answer = drawResponse(new Response(body, { status: 201, headers: { "content-type": "text/html; charset=utf-8", "content-length": "9", etag: "a", "x-a": "b" } }));
    expect(await answer.text()).toBe(draw(page));
    expect([answer.status, answer.headers.get("content-length"), answer.headers.get("etag"), answer.headers.get("x-a")]).toEqual([201, null, null, "b"]);
    const json = new Response("<bisel-button>", { headers: { "content-type": "application/json" } });
    expect(drawResponse(json)).toBe(json);
    expect(drawStream()).toBeInstanceOf(TransformStream);
  });
});
