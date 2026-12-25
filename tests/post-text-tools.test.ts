import {test} from 'node:test';import assert from 'node:assert/strict';import {insertPostText} from '../src/lib/post-text-tools';
test('inserts or replaces at the cursor using browser offsets',()=>{
 assert.deepEqual(insertPostText('Xin bạn',4,7,'😀'),{text:'Xin 😀',caret:6});
 assert.deepEqual(insertPostText('😀abc',2,2,'#'),{text:'😀#abc',caret:3});
 assert.deepEqual(insertPostText('abc',100,100,'!'),{text:'abc!',caret:4});
});
test('respects code point limit including emoji and allows replacement',()=>{
 const text='a'.repeat(19999)+'😀';assert.equal(insertPostText(text,0,0,'x'),null);
 assert.equal(Array.from(insertPostText(text,0,1,'👍')!.text).length,20000);
});
