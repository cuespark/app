//#region ../ui/src/lib/components/variable-autocomplete/variable-token.ts
var e = /^[a-zA-Z_][a-zA-Z0-9_]*$/;
function t(t, n) {
	let r = t.slice(0, n), i = r.lastIndexOf("{");
	if (i === -1) return null;
	let a = r.slice(i + 1);
	return a.length > 0 && !e.test(a) ? null : {
		start: i,
		end: n,
		query: a
	};
}
function n(e, t, n) {
	let r = e.slice(t.end), i = /^[a-zA-Z0-9_]*\}/.exec(r);
	i && (r = r.slice(i[0].length));
	let a = `{${n}}`;
	return {
		text: `${e.slice(0, t.start)}${a}${r}`,
		caret: t.start + a.length
	};
}
function r(e, t) {
	if (!t) return e;
	let n = t.toLowerCase(), r = [], i = [];
	for (let t of e) {
		let e = t.key.toLowerCase();
		e.startsWith(n) ? r.push(t) : (e.includes(n) || t.label.toLowerCase().includes(n)) && i.push(t);
	}
	return [...r, ...i];
}
//#endregion
export { t as n, r, n as t };
