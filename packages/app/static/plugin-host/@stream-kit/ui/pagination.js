import { Bn as e, Dn as t, Dr as n, Hr as r, Lt as i, Sn as a, Ur as o, Vt as s, _r as c, a as l, bn as u, cr as d, ei as f, hn as p, lr as m, nr as h, o as g, ot as _, sr as v, ti as y, ur as b, xn as x, yr as S } from "../../chunks/client-BFeMv2Ma.js";
import { t as C } from "../../chunks/utils-Dqp4W1j8.js";
import "../../chunks/disclose-version-CI8I6yeK.js";
import { t as w } from "../../chunks/button-DGOI4Wpk.js";
import "../../chunks/button-CBfuPA65.js";
//#region ../ui/src/lib/components/pagination/pagination.svelte
var T = /* @__PURE__ */ new Set([
	"$$slots",
	"$$events",
	"$$legacy",
	"page",
	"pageCount",
	"onPageChange",
	"siblings",
	"summary",
	"label",
	"previousLabel",
	"nextLabel",
	"pageLabel",
	"class"
]), E = a("<p class=\"text-xs text-dark-300 tabular-nums\"> </p>"), D = a("<span class=\"px-1 text-xs text-dark-300\" aria-hidden=\"true\">…</span>"), O = a("<nav><!> <div class=\"ml-auto flex items-center gap-1\"><!> <!> <!></div></nav>");
function k(a, c) {
	o(c, !0);
	let S = l(c, "page", 15), k = l(c, "siblings", 3, 1), A = l(c, "label", 3, "Pagination"), j = l(c, "previousLabel", 3, "Previous page"), M = l(c, "nextLabel", 3, "Next page"), N = l(c, "pageLabel", 3, (e) => `Page ${e}`), P = g(c, T), F = n(() => Math.min(Math.max(S(), 1), Math.max(c.pageCount, 1))), I = n(() => {
		let t = /* @__PURE__ */ new Set([1, c.pageCount]);
		for (let n = e(F) - k(); n <= e(F) + k(); n++) n >= 1 && n <= c.pageCount && t.add(n);
		let n = [], r = 0;
		for (let e of [...t].sort((e, t) => e - t)) e - r === 2 ? n.push(r + 1) : e - r > 2 && n.push(null), n.push(e), r = e;
		return n;
	});
	function L(t) {
		let n = Math.min(Math.max(t, 1), c.pageCount);
		n !== e(F) && (S(n), c.onPageChange?.(n));
	}
	var R = x(), z = d(R), B = (r) => {
		var a = O();
		_(a, (e) => ({
			...P,
			"aria-label": A(),
			class: e
		}), [() => C("flex flex-wrap items-center justify-between gap-3", c.class)]);
		var o = v(a), l = (e) => {
			var t = E(), n = m(t, !0);
			h(() => p(n, c.summary)), u(e, t);
		};
		s(o, (e) => {
			c.summary && e(l);
		});
		var g = b(o, 2), S = v(g);
		{
			let t = n(() => e(F) <= 1);
			w(S, {
				variant: "ghost",
				size: "icon-sm",
				icon: "ri:arrow-left-s-line",
				get "aria-label"() {
					return j();
				},
				get disabled() {
					return e(t);
				},
				onclick: () => L(e(F) - 1)
			});
		}
		var T = b(S, 2);
		i(T, 19, () => e(I), (e, t) => e ?? `gap-${t}`, (r, i) => {
			var a = x(), o = d(a), c = (e) => {
				var t = D();
				u(e, t);
			}, l = (r) => {
				{
					let a = n(() => e(i) === e(F) ? "default" : "ghost"), o = n(() => N()(e(i))), s = n(() => e(i) === e(F) ? "page" : void 0);
					w(r, {
						get variant() {
							return e(a);
						},
						size: "sm",
						class: "min-w-8 px-2 tabular-nums",
						get "aria-label"() {
							return e(o);
						},
						get "aria-current"() {
							return e(s);
						},
						onclick: () => L(e(i)),
						children: (n, r) => {
							f();
							var a = t();
							h(() => p(a, e(i))), u(n, a);
						},
						$$slots: { default: !0 }
					});
				}
			};
			s(o, (t) => {
				e(i) === null ? t(c) : t(l, -1);
			}), u(r, a);
		});
		var k = b(T, 2);
		{
			let t = n(() => e(F) >= c.pageCount);
			w(k, {
				variant: "ghost",
				size: "icon-sm",
				icon: "ri:arrow-right-s-line",
				get "aria-label"() {
					return M();
				},
				get disabled() {
					return e(t);
				},
				onclick: () => L(e(F) + 1)
			});
		}
		y(g), y(a), u(r, a);
	};
	s(z, (e) => {
		c.pageCount > 1 && e(B);
	}), u(a, R), r();
}
//#endregion
//#region ../ui/src/lib/components/pagination/paginator.svelte.ts
var A = class {
	pageSize;
	#e;
	#t = S(1);
	constructor(e, t = {}) {
		this.#e = e, this.pageSize = Math.max(1, Math.floor(t.pageSize ?? 50));
	}
	#n = n(() => this.#e().length);
	get total() {
		return e(this.#n);
	}
	set total(e) {
		c(this.#n, e);
	}
	#r = n(() => Math.max(1, Math.ceil(this.total / this.pageSize)));
	get pageCount() {
		return e(this.#r);
	}
	set pageCount(e) {
		c(this.#r, e);
	}
	get page() {
		return Math.min(e(this.#t), this.pageCount);
	}
	set page(e) {
		c(this.#t, Math.min(Math.max(Math.floor(e) || 1, 1), this.pageCount), !0);
	}
	#i = n(() => (this.page - 1) * this.pageSize);
	get start() {
		return e(this.#i);
	}
	set start(e) {
		c(this.#i, e);
	}
	#a = n(() => Math.min(this.start + this.pageSize, this.total));
	get end() {
		return e(this.#a);
	}
	set end(e) {
		c(this.#a, e);
	}
	#o = n(() => this.#e().slice(this.start, this.end));
	get items() {
		return e(this.#o);
	}
	set items(e) {
		c(this.#o, e);
	}
	reset() {
		c(this.#t, 1);
	}
};
//#endregion
export { k as Pagination, A as Paginator };
