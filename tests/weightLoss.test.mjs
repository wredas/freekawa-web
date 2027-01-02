import test from "node:test";
import assert from "node:assert/strict";
import {weights, withWeightLoss} from "../src/utils/roastLog.ts";

test("loss works on older batches and recomputes when details change",()=>{
    assert.deepEqual(weights({green:"100",roasted:"86"}).loss,{grams:14,percent:14});
    const old={green:"50",roasted:"43.2"};
    const saved=withWeightLoss(old);
    assert.deepEqual(weights(old).loss,{grams:6.8,percent:13.6});
    assert.deepEqual(saved.weightLoss,weights(old).loss);
    assert.deepEqual(withWeightLoss({...saved,green:"48"}).weightLoss,{grams:4.8,percent:10});
    assert.equal(withWeightLoss({...saved,roasted:""}).weightLoss,null);
    assert.equal(old.weightLoss,undefined);
});
test("no invented loss for missing or inconsistent weights",()=>{
    for(const roasted of ["","0","NaN","-1","50","51","Infinity"])
        assert.equal(weights({green:"50",roasted}).loss,null);
    assert.deepEqual(weights({green:"",roasted:"44"}),{greenGrams:null,roastedGrams:44,loss:null});
});
