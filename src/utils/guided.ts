import type {NewProfileTemplate,RoastCategory,RoastDegree} from "../data/newProfileTemplates.ts";
import {originals,type Original} from "../data/originals.ts";
import {originalCurve} from "./originals.ts";

export const goals = {
    "Bright & fruity":"Light",
    "Balanced":"Light-Medium",
    "Sweet & round":"Medium",
    "Rich & bold":"Medium-Dark",
} satisfies Record<string,RoastDegree>;
export const processes=["Natural","Washed","Honey","Semi-washed","Unknown"] as const;
export const fermentations=["Unspecified","Anaerobic","Yeast","Carbonic maceration","Co-ferment","Controlled fermentation"] as const;
export const varieties=["Unspecified","Heirloom","Pacamara","Gesha","Pache","Pink Bourbon","Caturra","Catuai"] as const;
export interface Preferences {
    brew:RoastCategory;
    process:typeof processes[number];
    fermentation:typeof fermentations[number];
    variety:typeof varieties[number];
    goal:keyof typeof goals;
}
export const initialGuide:Preferences={
    brew:"Filter",process:"Natural",fermentation:"Unspecified",variety:"Unspecified",goal:"Balanced"
};

export type Suggestion = {
    recipe:Original | NewProfileTemplate;
    title:string;
    source:"IKAWA Home original"|"IKAWA Home template";
    reason:string;
    caveat:string;
};
const usable=originals.filter(r=>!originalCurve(r).reviewOnly);
const degrees:RoastDegree[]=["Light","Light-Medium","Medium","Medium-Dark","Dark"];
function sourceDegree(r:Original){
    // Only use unambiguous labels. The two Dumerso labels describe the same curve.
    const labels=r.sourceName.match(/\b(light-medium|medium-dark|light|medium|dark)\b/gi);
    return labels?.length===1?degrees.find(d=>d.toLowerCase()===labels[0].toLowerCase()):undefined;
}

// Rank documented attributes, never translate fermentation into heat or fan changes.
export function suggest(p:Preferences,templates:NewProfileTemplate[]):Suggestion[]{
    const degree=goals[p.goal];
    const processKnown=p.process!=="Unknown";
    const details=[p.fermentation,p.variety].filter(s=>s!=="Unspecified");
    const standard=p.process==="Natural"||p.process==="Washed";
    const references=usable.flatMap(r=>{
        if(r.brew!==p.brew || (processKnown && r.process && p.process!==r.process))return [];
        const tags=r.tags.split(" · ");
        const confirmed=details.filter(s=>tags.includes(s) || (s==="Yeast" && tags.includes("Wine yeast")));
        // An infusion is a comparison for a co-ferment, not proof of co-fermentation.
        const related=p.fermentation==="Co-ferment" && tags.includes("Strawberry infusion");
        const matchedProcess=p.process===r.process;
        // Generic Natural/Washed inputs are better served by the standard library.
        if(!confirmed.length && !related && (standard || !matchedProcess))return [];
        const label=sourceDegree(r);
        const missing=details.filter(s=>!confirmed.includes(s));
        const matches=[p.brew,...(matchedProcess?[r.process]:[]),...confirmed];
        const issues=[
            !r.process && "IKAWA does not list the base process.",
            related && "Strawberry infusion is a related example only.",
            missing.length>0 && "Unconfirmed for this coffee · "+missing.join(" · ")+".",
            label!==degree && (label?`IKAWA lists ${label}. Your taste goal points to ${degree}.`:"Roast level uncertain."),
        ].filter(Boolean);
        const distance=label?Math.abs(degrees.indexOf(degree)-degrees.indexOf(label)):5;
        return [{
            confirmed,
            score:confirmed.length*40+Number(matchedProcess)*20+Number(related)*10-distance,
            recipe:r,title:r.coffee,source:"IKAWA Home original" as const,
            reason:"Matches "+matches.join(" · ")+".",
            caveat:issues.join(" ")
        }];
    }).sort((a,b)=>b.score-a.score);

    // Keep an explicit goal-based comparison, even if the best coffee match is darker.
    const bases:Suggestion[]=templates.filter(t=>t.category===p.brew && t.roastDegree===degree &&
        t.developmentTime==="Medium" && (!standard||p.process===t.process))
        .sort((a,b)=>a.process.localeCompare(b.process))
        .map(t=>({
            recipe:t,title:t.process+" · "+degree,source:"IKAWA Home template" as const,
            reason:`ROASTWORKS pairs “${p.goal}” with ${degree} for ${p.brew.toLowerCase()}.`,
            caveat:[
                !standard && (processKnown?`No ${p.process} template. Compare with ${t.process}.`:"Base process unknown. Check before choosing."),
                details.length>0 && "Does not account for "+details.join(" or ")+"."
            ].filter(Boolean).join(" ")
        }));
    const best=references[0];
    // Offer complementary matches (e.g. one for Pacamara and another for anaerobic).
    const second=references.find(r=>r.recipe.coffee!==best.recipe.coffee &&
        r.confirmed.some(detail=>!best.confirmed.includes(detail)));
    const picks:Suggestion[]=[];
    if(best)picks.push(best);
    if(second)picks.push(second);
    return [...picks,...bases];
}
