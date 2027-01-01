import test from "node:test";
import assert from "node:assert/strict";
import {saveEntry,copyName,copyEntry,LibraryConflict} from "../src/utils/library.ts";
import {appReducer,initialAppState} from "../src/app/reducer.ts";

const original={profile_name:"Natural",device_token:"A",curve_points:[{x:0,y:500}],
    metadata:{origin:"Ethiopia",short_id:"id",share_token:"share"}};
const source=JSON.stringify(original);

test("editing one of two same-name recipes and renaming it preserves old batch snapshots",()=>{
    const other={...original,device_token:"B"};
    const batch={recipe:original};
    const draft={...original,profile_name:"Filter",device_token:"C",curve_points:[{x:0,y:600}]};
    const saved=saveEntry([other,original],draft,source);
    draft.curve_points[0].y=700;
    assert.equal(saved.length,2);
    assert.equal(saved[0],other);
    assert.equal(saved[1].curve_points[0].y,600);
    assert.equal(JSON.stringify(batch.recipe),source);
    assert.equal(saveEntry(saved,draft,JSON.stringify(saved[1])).length,2);
    assert.throws(()=>saveEntry(saved,draft,source),LibraryConflict);
});
test("duplicate and save as create independent variants",()=>{
    const copy=copyEntry(original,copyName([original],original),"B");
    const list=saveEntry([original],copy,null);
    assert.equal(list.length,2);
    assert.equal(copyName(list,original),"Natural · copy 2");
    assert.deepEqual(copy.metadata,{origin:"Ethiopia"});
    const variant=copyEntry(copy," Light ","C");
    const saved=saveEntry(list,variant,null);
    assert.equal(saved[0].profile_name,"Light");
    assert.equal(saved[0].device_token,"C");
    assert.equal(saved.length,3);
    assert.equal(JSON.stringify(original),source);
});
test("edits and undo preserve library identity but loading another draft detaches it",()=>{
    const state={...initialAppState,profile:original,librarySource:source};
    const edit=appReducer(state,{type:"edit",value:{...original,profile_name:"Light"}});
    const undo=appReducer(edit,{type:"undo"});
    assert.equal(undo.librarySource,source);
    const token=appReducer(undo,{type:"setField",key:"profile",value:p=>({...p,device_token:"new"})});
    assert.equal(token.librarySource,source);
    assert.equal(appReducer(token,{type:"setField",key:"profile",value:original}).librarySource,null);
});
