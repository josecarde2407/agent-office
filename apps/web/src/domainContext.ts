import type {DomainContext} from '../../../packages/domain/src/projects';

// Browser adapter: the domain receives IDs and time explicitly.
export const domainContext:DomainContext={newId:()=>crypto.randomUUID(),now:()=>new Date().toISOString()};
