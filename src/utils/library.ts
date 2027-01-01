import type {IkawaProfile as Recipe} from "../types/profile";

// Library identity stays outside the profile sent to the roaster.
export type Entry = {id:string; recipe:Recipe};
export class LibraryConflict extends Error {}
export class NameConflict extends Error {}

const clean=(value:string)=> (value||"").normalize("NFC").trim().replace(/\s+/g," ");
const key=(value:string)=>clean(value).toLowerCase();

export function nameError(entries:Entry[],name:string,ownId?:string){
    const normalized=key(name);
    if(!normalized)return "Enter a recipe name before saving.";
    if(entries.some(e=>e.id!==ownId && key(e.recipe.profile_name)===normalized))
        return "That name is already in Library. Choose another.";
    return "";
}

function available(names:Set<string>,base:string){
    let name=base;
    for(let i=2;names.has(key(name));i++)name=base+" "+i;
    return name;
}

// Assign IDs once to pre-ID recipes without touching batch snapshots.
export function upgradeLibrary(recipes:Recipe[]):Entry[]{
    const names=new Set<string>();
    const reserved=new Set(recipes.map(r=>key(r.profile_name)));
    return recipes.map(r=>{
        const base=clean(r.profile_name)||"Untitled recipe";
        const name=names.has(key(base))?available(reserved,base):base;
        names.add(key(name));
        reserved.add(key(name));
        return {id:crypto.randomUUID(),recipe:{...r,profile_name:name}};
    });
}

export function saveEntry(entries:Entry[],draft:Recipe,source:Entry|null){
    const current=source && entries.find(e=>e.id===source.id);
    // Compare the opened snapshot only to guard against stale edits in another tab.
    if(source && (!current || JSON.stringify(current.recipe)!==JSON.stringify(source.recipe)))
        throw new LibraryConflict();
    const error=nameError(entries,draft.profile_name,source?.id);
    if(error)throw new NameConflict(error);
    const recipe=structuredClone(draft);
    recipe.profile_name=clean(draft.profile_name);
    const entry={id:source?.id??crypto.randomUUID(),recipe};
    return {entry,recipes:source?entries.map(e=>e.id===source.id?entry:e):[entry,...entries]};
}

export function copyName(entries:Entry[],original:Recipe){
    return available(new Set(entries.map(e=>key(e.recipe.profile_name))),
        (clean(original.profile_name)||"Recipe")+" · copy");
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
