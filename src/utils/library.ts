import type {IkawaProfile as Recipe} from "../types/profile";

export class LibraryConflict extends Error {}

// Older library entries have no immutable ID. Keep the original serialized
// entry as an optimistic edit token, independent of the draft's device token.
export function saveEntry(recipes:Recipe[],draft:Recipe,source:string|null){
    const value=structuredClone(draft);
    if(source===null&&recipes.some(r=>JSON.stringify(r)===JSON.stringify(value)))return recipes;
    if(source===null)return [value,...recipes];
    const matches=recipes.map(r=>JSON.stringify(r)===source);
    if(matches.filter(Boolean).length!==1)throw new LibraryConflict();
    return recipes.map((r,i)=>matches[i]?value:r);
}

export function copyName(recipes:Recipe[],original:Recipe){
    const base=((original.profile_name||"").trim()||"Recipe")+" · copy";
    const names=new Set(recipes.map(r=>(r.profile_name||"").trim().toLowerCase()));
    let name=base;
    for(let i=2;names.has(name.toLowerCase());i++)name=base+" "+i;
    return name;
}

export function copyEntry(original:Recipe,name:string,token:string){
    const copy=structuredClone(original);
    copy.profile_name=name.trim();
    copy.device_token=token;
    if(copy.metadata){
        delete copy.metadata.short_id;
        delete copy.metadata.share_token;
    }
    return copy;
}
