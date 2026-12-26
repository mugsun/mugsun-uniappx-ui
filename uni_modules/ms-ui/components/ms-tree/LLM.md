# ms-tree

树形列表：扁平可见行渲染（不递归子组件），支持展开/折叠、异步懒加载、多选勾选与结构化分类、父子联动半选、深层级缩进与 `#node` 自定义节点插槽。

## props

| 名 | 类型 | 默认 | 说明 |
| --- | --- | --- | --- |
| list | `Record<string, any>[]` | `[]` | 树数据源，默认字段 `id` / `text` / `children` / `disabled` / `hasChildren` |
| value | `string[]` | `[]` | 受控选中 id 列表 |
| folderIds | `string[]` | `[]` | 受控展开 id 列表（深层 id 会自动打开祖先） |
| checkable | `boolean` | `true` | 是否显示复选框 |
| parentLink | `boolean` | `false` | 父子勾选联动与半选推导 |
| disabledParent | `boolean` | `false` | 禁止有子节点的父级勾选（仍可展开） |
| disabled | `boolean` | `false` | 整树禁用勾选（仍可展开） |
| idKey | `string` | `'id'` | 节点主键字段名 |
| labelKey | `string` | `'text'` | 节点文案字段名 |
| loadChildren | `((node, id) => Promise<Record<string, any>[]>) \| null` | `null` | 异步懒加载回调；结果缓存于内部 `loadedMap`，不修改宿主 `list` |
| hasChildrenKey | `string` | `'hasChildren'` | 懒加载场景声明节点存在未加载子树的布尔字段名 |

## emits

- `update:value(ids: string[])`
- `update:folderIds(ids: string[])`
- `change(ids: string[], detail: MsTreeCheckedDetail)` — `detail` 含 `{ checkedIds, parentIds, leafIds, halfCheckedIds }`
- `expand-change(ids: string[])`
- `node-click(id: string)`
- `load-error({ id: string, message: string })`

## slots

- `node({ node, id, label, depth, expanded, checked, indeterminate, hasChildren, loading, disabled })` — 自定义节点正文与右侧操作区

## expose

- `getCheckedDetail()` — 返回 `{ checkedIds, parentIds, leafIds, halfCheckedIds }`
- `clearLoadedCache(id?: string)` — 清除指定节点或全部异步懒加载缓存

## 实现要点

- 展开图标 `arrow-right-s-line` / `arrow-down-s-line`，懒加载期间展示 `ms-loading`；勾选复用 `ms-checkbox`。
- 缩进按 `depth * 16px` 动态计算（上限 12 级护栏），不依赖固定层级数；工具函数位于同目录 `tree-util.ts`。
