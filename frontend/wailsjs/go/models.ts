export namespace store {
	
	export class Project {
	    id: string;
	    name: string;
	    createdAt: string;
	    updatedAt: string;
	    deletedAt?: string;
	    model: string;
	
	    static createFrom(source: any = {}) {
	        return new Project(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.name = source["name"];
	        this.createdAt = source["createdAt"];
	        this.updatedAt = source["updatedAt"];
	        this.deletedAt = source["deletedAt"];
	        this.model = source["model"];
	    }
	}
	export class ProjectMeta {
	    id: string;
	    name: string;
	    createdAt: string;
	    updatedAt: string;
	    deletedAt?: string;
	
	    static createFrom(source: any = {}) {
	        return new ProjectMeta(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.name = source["name"];
	        this.createdAt = source["createdAt"];
	        this.updatedAt = source["updatedAt"];
	        this.deletedAt = source["deletedAt"];
	    }
	}
	export class Version {
	    id: string;
	    projectId: string;
	    createdAt: string;
	    updatedAt: string;
	    author: string;
	    actions: string;
	    sql?: string;
	    dbml?: string;
	    model?: string;
	
	    static createFrom(source: any = {}) {
	        return new Version(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.projectId = source["projectId"];
	        this.createdAt = source["createdAt"];
	        this.updatedAt = source["updatedAt"];
	        this.author = source["author"];
	        this.actions = source["actions"];
	        this.sql = source["sql"];
	        this.dbml = source["dbml"];
	        this.model = source["model"];
	    }
	}
	export class Workspace {
	    openIds: string[];
	    activeId: string;
	
	    static createFrom(source: any = {}) {
	        return new Workspace(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.openIds = source["openIds"];
	        this.activeId = source["activeId"];
	    }
	}

}

