import { getMenuItems, saveMenuItems, defaultMenuItems } from '../src/utils/menu';

beforeEach(() => {
  localStorage.clear();
});

describe('menu storage (MENU-01)', () => {
  test('seeds the default menu on first load', () => {
    const items = getMenuItems();
    expect(items).toHaveLength(defaultMenuItems.length);
    expect(JSON.parse(localStorage.getItem('palitdaan_menu_items'))).toHaveLength(defaultMenuItems.length);
  });

  test('returns saved items', () => {
    saveMenuItems([{ id: 99, name: 'Lumpia', price: 20, stock: 5 }]);
    expect(getMenuItems()).toEqual([{ id: 99, name: 'Lumpia', price: 20, stock: 5 }]);
  });

  test('treats invalid stock values as 0', () => {
    saveMenuItems([
      { id: 1, name: 'A', stock: -3 },
      { id: 2, name: 'B', stock: 2.5 },
      { id: 3, name: 'C' },
    ]);
    expect(getMenuItems().map((item) => item.stock)).toEqual([0, 0, 0]);
  });

  test('throws when stored menu data is not an array', () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    localStorage.setItem('palitdaan_menu_items', JSON.stringify({ not: 'an array' }));
    expect(() => getMenuItems()).toThrow();
    console.error.mockRestore();
  });
});
