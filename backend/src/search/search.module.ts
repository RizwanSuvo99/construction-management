import { Controller, Get, Injectable, Module, Query } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { ListQuery, Me } from "../common/http.js";
import type { Principal } from "../common/principal.js";
import { Text } from "../common/validation.js";
import { DocumentsModule, DocumentsService } from "../documents/documents.module.js";
import { ExpensesModule } from "../expenses/expenses.module.js";
import { ExpensesService } from "../expenses/expenses.service.js";
import { ProjectsModule } from "../projects/projects.module.js";
import { ProjectsService } from "../projects/projects.service.js";
import { SuppliersModule, SuppliersService } from "../suppliers/suppliers.module.js";
import { WorkforceModule, WorkforceService } from "../workforce/workforce.module.js";

export class SearchQuery {
  @Text(100) q: string;
}

@Injectable()
export class SearchService {
  constructor(
    private readonly projects: ProjectsService,
    private readonly expenses: ExpensesService,
    private readonly suppliers: SuppliersService,
    private readonly workforce: WorkforceService,
    private readonly documents: DocumentsService,
  ) {}

  /** The first few matches in each module the user can open. */
  async find(me: Principal, q: string) {
    const query = Object.assign(new ListQuery(), { search: q, pageSize: 6 });
    const none = Promise.resolve({ data: [] });
    const [projects, expenses, suppliers, employees, documents] = await Promise.all([
      me.can("projects", "view") ? this.projects.list(me, query) : none,
      me.can("expenses", "view") ? this.expenses.list(me, query) : none,
      me.can("suppliers", "view") ? this.suppliers.list(query) : none,
      me.can("workforce", "view") ? this.workforce.list(me, query) : none,
      me.can("documents", "view") ? this.documents.list(me, query) : none,
    ]);
    return { projects: projects.data, expenses: expenses.data, suppliers: suppliers.data, employees: employees.data, documents: documents.data };
  }
}

@ApiTags("Search")
@Controller("search")
export class SearchController {
  constructor(private readonly search: SearchService) {}

  @ApiOperation({ summary: "Search projects, bills, suppliers, people and documents together" })
  @Get()
  find(@Me() me: Principal, @Query() query: SearchQuery) {
    return this.search.find(me, query.q);
  }
}

@Module({ imports: [ProjectsModule, ExpensesModule, SuppliersModule, WorkforceModule, DocumentsModule], controllers: [SearchController], providers: [SearchService] })
export class SearchModule {}
