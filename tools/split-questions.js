/* splits data/questions.js into data/q/<gradeKey>.js + data/q/index.js */
const fs=require('fs'),path=require('path');
const ROOT=path.join(__dirname,'..');
const src=fs.readFileSync(path.join(ROOT,'data/questions.js'),'utf8');
const bank=JSON.parse(src.replace(/^window\.V3_QUESTION_DATA = /,'').replace(/;\n$/,''));
const KEYS={'الصف الرابع الابتدائي':'p4','الصف الخامس الابتدائي':'p5','الصف السادس الابتدائي':'p6',
 'الصف الأول الإعدادي':'m1','الصف الثاني الإعدادي':'m2','الصف الثالث الإعدادي':'m3',
 'الصف الأول الثانوي':'s1','الصف الثاني الثانوي':'s2'};
const ONLY=process.argv.includes('--all')?null:['p4'];
const groups={};
for(const q of bank.questions){ const k=KEYS[q.grade]; if(!k){ console.warn('unknown grade',q.grade); continue; } if(ONLY&&ONLY.indexOf(k)<0) continue; (groups[k]=groups[k]||[]).push(q); }
const outDir=path.join(ROOT,'data/q'); fs.mkdirSync(outDir,{recursive:true});
const index={schemaVersion:bank.schemaVersion||1,generatedAt:bank.generatedAt,grades:{}};
let total=0;
for(const k of Object.keys(groups)){
  const qs=groups[k];
  const payload={key:k,grade:qs[0].grade,subject:qs[0].subject,stage:qs[0].stage,questions:qs,assets:{}};
  const txt='window.V3_QUESTION_GRADE = '+JSON.stringify(payload)+';\n';
  fs.writeFileSync(path.join(outDir,k+'.js'),txt);
  const lessons={}; for(const q of qs){ const id=q.lessonId||q.lesson; const e=lessons[id]=lessons[id]||{id,title:q.lesson||q.lessonLabel||id,unit:q.unit||'',count:0}; e.count++; }
  index.grades[k]={name:qs[0].grade,subject:qs[0].subject,stage:qs[0].stage,count:qs.length,lessons:Object.values(lessons)};
  total+=qs.length;
  console.log(k, qs.length, 'questions', (txt.length/1024|0)+'KB');
}
fs.writeFileSync(path.join(outDir,'index.js'),'window.V3_QUESTION_INDEX = '+JSON.stringify(index)+';\n');
console.log('index', (fs.statSync(path.join(outDir,'index.js')).size/1024|0)+'KB','total',total);
