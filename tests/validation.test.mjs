import {test} from 'node:test';import assert from 'node:assert/strict';import {validateGame} from '../src/validate.mjs';
const g={title:'Red Dead Redemption 2',poster:'https://example.com/image.jpg',developer:'Rockstar Games',release:'2018-10-26',genre:'Adventure',synopsis:'A western.',status:'completed',rating:9.5};
test('accepts saved game, blank rating, and zero rating',()=>{assert.equal(validateGame(g),g);validateGame({...g,rating:null});validateGame({...g,rating:0});});
test('rejects invalid ratings, unsafe artwork, malformed backup records',()=>{for(const data of [null,[],{...g,title:''},{...g,rating:11},{...g,rating:NaN},{...g,rating:'9'},{...g,poster:'javascript:alert(1)'},{...g,status:'unknown'},{...g,rawgId:-1},{...g,synopsis:3}])assert.throws(()=>validateGame(data));});
