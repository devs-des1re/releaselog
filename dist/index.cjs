"use strict";var g=require("node:crypto"),l=require("node:fs");var f={info:"\x1B[36m",warn:"\x1B[33m",error:"\x1B[31m"},u="\x1B[0m",w=process.env.NODE_ENV!=="production";function t(r,n,o){let e=new Date().toISOString(),s=r.toUpperCase().padEnd(5),p=w?`${f[r]}${s}${u}`:s,i=`${e} ${p} ${n}`,c=r==="error"?console.error:r==="warn"?console.warn:console.log;o===void 0?c(i):c(i,o)}var a={info:(r,n)=>t("info",r,n),warn:(r,n)=>t("warn",r,n),error:(r,n)=>t("error",r,n)};function d(){let r=process.env.INPUT_TAG?.trim();if(r)return r;let n=process.env.GITHUB_REF??"";if(n.startsWith("refs/tags/"))return n.slice(10);throw new Error("No tag to release. Run the action on a tag push or set the tag input.")}function m(r,n){let o=process.env.GITHUB_OUTPUT;if(!o)return;let e=(0,g.randomUUID)();(0,l.appendFileSync)(o,`${r}<<${e}
${n}
${e}
`)}function $(r){let n=r.replaceAll("%","%25").replaceAll("\r","%0D").replaceAll(`
`,"%0A");process.stdout.write(`::error::${n}
`),process.exitCode=1}try{let r=d();a.info(`Releasing ${r}`),m("tag",r)}catch(r){$(r instanceof Error?r.message:String(r))}
