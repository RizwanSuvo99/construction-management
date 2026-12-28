import type { DataSource } from "./data-source";
import { MockDataSource } from "./mock-data-source";

/** Replace with an HTTP implementation of `DataSource` when the backend is ready. */
export const dataSource: DataSource = new MockDataSource();
