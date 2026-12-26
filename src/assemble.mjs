// Run with node src/assemble.mjs after editing the sources.
// The resulting index.html needs only a local WebGL 2 browser.
import {readFileSync,writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
const source=name=>readFileSync(new URL(name,import.meta.url),'utf8');

// The sources keep their comments and indentation; the page is built without them, which
// keeps it inside its size budget. A small tokenizer walks each script so that strings and
// regular expressions pass through untouched. Template literals hold the GLSL: their text
// loses its // comments, indentation and blank lines but keeps every line break, and the
// expressions inside ${} are compacted as script. Nothing is renamed or reordered.
const isWord=c=>/[\w$]/.test(c);
const keyword=/^(return|typeof|case|do|else|in|of|new|delete|void|throw|instanceof|yield|await)$/;
// atLine: whether the text begins a line (it follows the opening backtick).
function glsl(text,atLine){
  return text.split('\n').map((line,i)=>{
    const c=line.indexOf('//');
    if(c>=0)line=line.slice(0,c);
    line=line.replace(/[ \t]+$/,'');
    return i||atLine?line.replace(/^[ \t]+/,''):line;
  }).join('\n').replace(/\n{2,}/g,'\n');
}
export function compact(js){
  let out='',last='',i=0,prev='',space=false,line=false;
  // prev is the last token kept, to tell a regular expression from a division. Each open
  // template literal counts how many braces deep its current ${} expression is.
  const templates=[];
  // Remember the last character without indexing into the growing output string.
  const append=tok=>{out+=tok;last=tok[tok.length-1]};
  const emit=tok=>{
    const a=last,b=tok[0];
    // A line break stays unless the token before or after makes it unneeded,
    // so automatic semicolon insertion sees exactly what it saw before.
    if(line&&out&&!';{,(['.includes(a)&&!')]},.'.includes(b))out+='\n';
    else if((space||line)&&(isWord(a)&&isWord(b)||a===b&&'+-'.includes(a)||a==='/'&&b==='/'))out+=' ';
    append(tok);space=line=false;
  };
  // Template text, from just after a backtick or a ${}'s closing brace, to the next ${ or
  // the closing backtick.
  function text(){
    const atLine=js[i-1]==='`';
    let t='';
    while(i<js.length){
      const c=js[i];
      if(c==='\\'){t+=js.slice(i,i+2);i+=2;continue}
      if(c==='`'){append(glsl(t,atLine)+'`');i++;templates.pop();prev='`';return}
      if(c==='$'&&js[i+1]==='{'){
        // A // comment must not swallow the expression after it: keep such a piece as written.
        append((/\/\/[^\n]*$/.test(t)?t:glsl(t,atLine))+'${');
        i+=2;templates[templates.length-1]=0;prev='{';space=line=false;return;
      }
      t+=c;i++;
    }
    throw Error('Unterminated template literal');
  }
  while(i<js.length){
    const c=js[i],d=js[i+1];
    if(c==='\n'){line=true;i++;continue}
    if(c===' '||c==='\t'||c==='\r'){space=true;i++;continue}
    if(c==='/'&&d==='/'){while(i<js.length&&js[i]!=='\n')i++;continue}
    if(c==='/'&&d==='*'){
      const e=js.indexOf('*/',i+2);
      if(e<0)throw Error('Unterminated comment');
      if(js.slice(i,e).includes('\n'))line=true;else space=true;
      i=e+2;continue;
    }
    if(c==='"'||c==="'"){
      let j=i+1;
      while(js[j]!==c){if(js[j]==='\\')j++;if(j>=js.length||js[j]==='\n')throw Error('Unterminated string');j++}
      emit(js.slice(i,j+1));prev='"';i=j+1;continue;
    }
    if(c==='`'){emit('`');i++;templates.push(-1);text();continue}
    const depth=templates.length-1;
    if(depth>=0&&templates[depth]>=0){
      if(c==='{')templates[depth]++;
      else if(c==='}'&&templates[depth]--===0){append('}');space=line=false;i++;text();continue}
    }
    if(c==='/'&&!(isWord(prev[prev.length-1]||'')&&!keyword.test(prev)||')]}"`'.includes(prev)&&prev)){
      // A regular expression literal.
      let j=i+1,inClass=false;
      while(inClass||js[j]!=='/'){
        if(j>=js.length||js[j]==='\n')throw Error('Unterminated regular expression');
        if(js[j]==='\\')j++;else if(js[j]==='[')inClass=true;else if(js[j]===']')inClass=false;
        j++;
      }
      j++;while(isWord(js[j]||''))j++;
      emit(js.slice(i,j));prev='/x/';i=j;continue;
    }
    if(isWord(c)||c==='.'&&/\d/.test(d)){
      // A name, keyword or number. Numbers may hold a point and a signed exponent: .5, 1e-7.
      const number=/[\d.]/.test(c);
      let j=i+1;
      while(j<js.length&&(isWord(js[j])||number&&(js[j]==='.'||'+-'.includes(js[j])&&/[eE]/.test(js[j-1]))))j++;
      emit(js.slice(i,j));prev=js.slice(i,j);i=j;continue;
    }
    emit(c);prev=c;i++;
  }
  return out+'\n';
}

export function build(){
  let count=0;
  const page=source('template.html').replace(/<script src="([\w.-]+\.js)"><\/script>/g,(_,name)=>{
    const text=compact(source(name));
    count++;
    if(/<\/script/i.test(text))throw Error('Unexpected script terminator in '+name);
    return '<script>\n// '+name+'\n'+text+'</script>';
  });
  if(!count||/(src|href)\s*=|https?:\/\/|fetch\s*\(/i.test(page.replace(/<script>[^]*?<\/script>/g,'')))throw Error('Check standalone HTML');
  return {page,count};
}
// Built when run directly, not when imported. Compared as file paths, so that it also
// holds on Windows, where a URL's path and the command line spell the same file differently.
if(process.argv[1]&&fileURLToPath(import.meta.url)===resolve(process.argv[1])){
  const {page,count}=build();
  writeFileSync(new URL('../index.html',import.meta.url),page);
  console.log('Built index.html ('+(Buffer.byteLength(page)/1024).toFixed(1)+' KB) with '+count+' scripts embedded.');
}
