export interface DirectoryUser {
  id: number;
  avatar: string;
  firstName: string;
  lastName: string;
  age: number;
  nationality: string;
  hobbies: string[];
}

export interface FacetValue {
  value: string;
  count: number;
}

export interface DirectoryPagination {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
}

export interface DirectoryQuery {
  q: string;
  nationalities: string[];
  hobbies: string[];
  sort: 'first_name' | 'last_name' | 'age' | 'nationality';
  direction: 'asc' | 'desc';
}

export interface UserDirectoryResponse {
  users: DirectoryUser[];
  pagination: DirectoryPagination;
  query: DirectoryQuery;
  facets: {
    nationalities: FacetValue[];
    hobbies: FacetValue[];
  };
}
