export type RootStackParamList = {
  Home: undefined;
  ItemDetail: { itemId: string };
  ItemForm: { itemId?: string; initialCategoryId?: string };
  Settings: undefined;
  Categories: undefined;
  ChangePin: undefined;
  Backup: undefined;
  CsvImport: undefined;
};
