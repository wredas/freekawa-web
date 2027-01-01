import test from "node:test";
import assert from "node:assert/strict";
import {fermentations,goals,initialGuide,processes,suggest,varieties} from "../src/utils/guided.ts";
import {NEW_PROFILE_TEMPLATES as templates} from "../src/data/newProfileTemplates.ts";
import {originalCurve} from "../src/utils/originals.ts";

const find=changes=>suggest({...initialGuide,...changes},templates);

test("anaerobic process and variety matches are explicit",()=>{
    const [koke,base]=find({fermentation:"Anaerobic",variety:"Heirloom",goal:"Bright & fruity"});
    assert.equal(koke.recipe.id,"home-53");
    assert.match(koke.reason,/Natural · Anaerobic · Heirloom/);
    assert.match(koke.caveat,/Medium/);
    assert.equal(base.recipe.roastDegree,"Light");
    assert.equal(find({fermentation:"Anaerobic",process:"Honey",brew:"Espresso"})[0].recipe.id,"home-27");
    assert.equal(find({fermentation:"Yeast",process:"Honey"})[0].recipe.id,"home-26");
});

test("exposes two incomplete references when no single coffee covers both",()=>{
    const picks=find({process:"Unknown",variety:"Pacamara",fermentation:"Anaerobic"});
    const pac=picks.find(o=>o.recipe.id==="home-59");
    assert.match(pac.caveat,/Unconfirmed.*Anaerobic/);
    assert.match(picks[0].caveat,/Pacamara/);
    const [related]=find({fermentation:"Co-ferment",process:"Honey"});
    assert.match(related.caveat,/related example/);
    assert.doesNotMatch(related.reason,/Co-ferment/);
});

test("missing and incompatible matches do not invent a process",()=>{
    const [base]=find({process:"Washed",fermentation:"Carbonic maceration",variety:"Pink Bourbon"});
    assert.equal(base.recipe.process,"Washed");
    assert.match(base.caveat,/Carbonic maceration/);
    assert.deepEqual(find({process:"Unknown"}).map(o=>o.recipe.process),["Natural","Washed"]);
    assert.equal(find({process:"Washed",variety:"Gesha"})[0].recipe.id,"home-63");
});

test("every supported combination preserves brew and a usable taste alternative",()=>{
    for(const brew of ["Filter","Espresso"])for(const process of processes)
    for(const variety of varieties)for(const fermentation of fermentations)for(const goal of Object.keys(goals)){
        const candidates=find({brew,process,variety,fermentation,goal});
        assert.ok(candidates.some(o=>o.recipe.roastDegree===goals[goal]));
        for(const {recipe:r} of candidates){
            if(r.coffee){
                assert.equal(r.brew,brew);
                assert.ok(!r.process||process==="Unknown"||r.process===process);
                assert.equal(originalCurve(r).reviewOnly,false);
            }else{
                assert.equal(r.category,brew);
                if(process==="Natural"||process==="Washed")assert.equal(r.process,process);
            }
        }
    }
});

test("every suggestion explains the source and the limits of the match",()=>{
    const [ref,base]=find({fermentation:"Anaerobic",variety:"Heirloom",goal:"Bright & fruity"});
    assert.equal(ref.source,"IKAWA Home original");
    assert.match(ref.reason,/Anaerobic · Heirloom/);
    assert.match(ref.caveat,/Medium.*Light/);
    assert.equal(base.source,"IKAWA Home template");
    assert.match(base.reason,/ROASTWORKS.*Bright & fruity.*Light/);
    assert.match(base.caveat,/Anaerobic.*Heirloom/);
    assert.equal(find({}).length,1);
    const four=find({process:"Honey",fermentation:"Anaerobic",variety:"Heirloom",goal:"Bright & fruity"});
    assert.equal(four.length,4);
    assert.match(four[2].caveat,/No Honey template/);
});
