// Run with node src/assemble.mjs after editing the sources.
// The resulting index.html needs only a local WebGL 2 browser.
import {readFileSync,writeFileSync} from 'node:fs';
const source=name=>readFileSync(new URL(name,import.meta.url),'utf8');
let count=0;
const page=source('template.html').replace(/<script src="([\w.-]+\.js)"><\/script>/g,(_,name)=>{
  const text=source(name);
  count++;
  if(/<\/script/i.test(text))throw Error('Unexpected script terminator in '+name);
  return '<script>\n// '+name+'\n'+text+'</script>';
});
if(!count||/(src|href)\s*=|https?:\/\/|fetch\s*\(/i.test(page.replace(/<script>[^]*?<\/script>/g,'')))throw Error('Check standalone HTML');
writeFileSync(new URL('../index.html',import.meta.url),page);
console.log('Built index.html with '+count+' scripts embedded.');
