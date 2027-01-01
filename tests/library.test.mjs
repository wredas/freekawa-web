import test from "node:test";
import assert from "node:assert/strict";
import {saveEntry,copyName,copyEntry,LibraryConflict,NameConflict,upgradeLibrary} from "../src/utils/library.ts";
import {appReducer,initialAppState} from "../src/app/reducer.ts";

const original={profile_name:"Natural",device_token:"A",curve_points:[{x:0,y:500}],
    metadata:{origin:"Ethiopia",short_id:"id",share_token:"share"}};
const source={id:"stable",recipe:original};

test("rename and edits preserve ID while historical snapshots stay independent",()=>{
    const batch={recipe:original};
    const draft={...original,profile_name:" Filter ",device_token:"C",curve_points:[{x:0,y:600}]};
    const {recipes,entry}=saveEntry([source],draft,source);
    draft.curve_points[0].y=700;
    assert.equal(recipes.length,1);
    assert.equal(entry.id,source.id);
    assert.equal(entry.recipe.profile_name,"Filter");
    assert.equal(entry.recipe.curve_points[0].y,600);
    assert.equal(batch.recipe.profile_name,"Natural");
    assert.equal(batch.recipe.curve_points[0].y,500);
    assert.equal(saveEntry(recipes,draft,entry).entry.id,source.id);
    assert.throws(()=>saveEntry(recipes,draft,source),LibraryConflict);
});

test("new recipes and renames require unique non-empty names",()=>{
    const other={id:"other",recipe:{...original,profile_name:"Café Filter"}};
    const list=[source,other];
    for(const name of ["","   "," CAFÉ   filter ","Café Filter"]){
        const draft={...original,profile_name:name};
        for(const target of [null,source])
            assert.throws(()=>saveEntry(list,draft,target),NameConflict);
    }
    const change=saveEntry(list,{...original,profile_name:"NATURAL"},source);
    assert.equal(change.entry.id,source.id);
    assert.equal(change.recipes[1],other);
});

test("older recipes receive distinct IDs without losing or taking existing names",()=>{
    const list=upgradeLibrary([original,{...original,profile_name:"natural "},{...original,profile_name:"Natural 2"}]);
    assert.deepEqual(list.map(e=>e.recipe.profile_name),["Natural","natural 3","Natural 2"]);
    assert.equal(new Set(list.map(e=>e.id)).size,3);
});

test("duplicate and save as create independent variants",()=>{
    const copy=copyEntry(original,copyName([source],original),"B");
    const list=saveEntry([source],copy,null).recipes;
    assert.equal(copyName(list,original),"Natural · copy 2");
    assert.deepEqual(copy.metadata,{origin:"Ethiopia"});
    const variant=copyEntry(copy," Light ","C");
    const saved=saveEntry(list,variant,null).recipes;
    assert.equal(saved[0].recipe.profile_name,"Light");
    assert.equal(saved[0].recipe.device_token,"C");
    assert.equal(new Set(saved.map(e=>e.id)).size,3);
    assert.equal(saved[2],source);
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
