// يولّد data/q/<صف>.js و data/q/index.js من data/questions.js (المصدر الوحيد)
const fs=require('fs'),path=require('path'),vm=require('vm');
const root=path.resolve(__dirname,'..');const w={};
vm.runInNewContext(fs.readFileSync(path.join(root,'data/questions.js'),'utf8'),{window:w});
const bank=w.V3_QUESTION_DATA;
const KEYS={'الصف الرابع الابتدائي':'p4','الصف الخامس الابتدائي':'p5','الصف السادس الابتدائي':'p6','الصف الأول الإعدادي':'m1','الصف الثاني الإعدادي':'m2','الصف الثالث الإعدادي':'m3','الصف الأول الثانوي':'s1','الصف الثاني الثانوي':'s2'};
const by={},idx={schemaVersion:1,generatedAt:new Date().toISOString(),grades:{}};
for(const q of bank.questions){const k=KEYS[q.grade];if(!k)throw new Error('unknown grade '+q.grade);(by[k]=by[k]||[]).push(q);
 const g=idx.grades[k]=idx.grades[k]||{name:q.grade,subject:q.subject,stage:q.stage,count:0,lessons:{}};g.count++;
 const id=q.lessonId||q.lesson;const L=g.lessons[id]=g.lessons[id]||{id,title:q.lesson||q.lessonLabel||id,unit:q.unit||'',count:0};L.count++;}
for(const k in by){const assets={};for(const q of by[k])if(q.imageKey&&bank.assets&&bank.assets[q.imageKey])assets[q.imageKey]=bank.assets[q.imageKey];
 const g=idx.grades[k];g.lessons=Object.values(g.lessons);
 fs.writeFileSync(path.join(root,'data/q',k+'.js'),'window.V3_QUESTION_GRADE = '+JSON.stringify({key:k,grade:g.name,subject:g.subject,stage:g.stage,questions:by[k],assets})+';\n');
 console.log(k,by[k].length,Object.keys(assets).length);}
fs.writeFileSync(path.join(root,'data/q/index.js'),'window.V3_QUESTION_INDEX = '+JSON.stringify(idx)+';\n');
