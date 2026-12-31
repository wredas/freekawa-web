import test from "node:test";
import assert from "node:assert/strict";
import { initialAppState, appReducer } from "../src/app/reducer.ts";
const field = (key,value) => ({type:"setField",key,value});
const edit = y => ({type:"edit",value:p=>({...p,curve_points:[{x:0,y:500},{x:1200,y}]})});
const start = appReducer(initialAppState,field("profile",{curve_points:[{x:0,y:500},{x:1200,y:1800}],device_token:"old"}));
const undo = {type:"undo"}, redo = {type:"redo"};
test("one undo per continuous drag and redo restores the final coordinate",()=>{
    const end = [field("draggingIdx",1),edit(1810),edit(1850),field("draggingIdx",null)].reduce(appReducer,start);
    const back = appReducer(end,undo);
    assert.deepEqual(back.profile,start.profile);
    assert.deepEqual(appReducer(back,redo).profile,end.profile);
});
test("editing after undo discards redo and a new recipe clears history",()=>{
    const state=[edit(1801),undo,edit(1802)].reduce(appReducer,start);
    assert.equal(state.history.future.length,0);
    const fresh=appReducer(state,field("profile",{profile_name:"New"}));
    assert.equal(appReducer(fresh,undo),fresh);
    assert.equal(fresh.history.past.length,0);
});
test("undo keeps regenerated session token, with history bounded to 50",()=>{
    const state=[edit(1810),field("profile",p=>({...p,device_token:"new"})),undo].reduce(appReducer,start);
    assert.equal(state.profile.device_token,"new");
    assert.equal(Array.from({length:60},(_,i)=>edit(1900+i)).reduce(appReducer,state).history.past.length,50);
});

import { clock, parseClock, insertion } from "../src/utils/editor.ts";

test("the time editor accepts mm:ss or compact digits without losing tenths",()=>{
    assert.equal(parseClock("0435"),2750);
    assert.equal(parseClock("4:35"),2750);
    assert.equal(parseClock("00:59,9"),599);
    for(const n of [0,599,600,2750,2999,7200]) assert.equal(parseClock(clock(n)),n);
    for(const s of ["", "4:60","12345","-123","1:2","1:20.33"]) assert.ok(Number.isNaN(parseClock(s)));
});
test("curve insertion stays strictly inside the selected segment after snapping",()=>{
    const points=[{x:0},{x:600},{x:1230}];
    assert.deepEqual(insertion(points,727,true),{index:2,x:730});
    assert.deepEqual(insertion(points,599,false),{index:1,x:599});
    for(const t of [-1,0,596,600,1229,1300,NaN]) assert.equal(insertion(points,t,true),null);
});
test("a sustained key press is one reversible edit",()=>{
    const state=[{type:"hold",active:true},edit(1810),edit(1820),edit(1830),{type:"hold",active:false}].reduce(appReducer,start);
    assert.deepEqual(appReducer(state,undo).profile,start.profile);
    assert.equal(state.history.past.length,1);
});
