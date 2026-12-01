import { StyleSheet, View } from 'react-native';

import { FolderCard, TypeCard } from '@/src/components/ui';
import { openStoreNode } from '@/src/lib/openStorefront';
import { childNodes, localText, nodeCover, type StoreNode, type StorefrontDocument } from '@/src/lib/storefrontDoc';
import { space } from '@/src/theme';

export function NodeGrid({
  nodes,
  language,
  doc,
  variant = 'folder',
}: {
  nodes: StoreNode[];
  language: 'en' | 'fr';
  doc: StorefrontDocument;
  variant?: 'folder' | 'card';
}) {
  const byKey = new Map(doc.nodes.map((node) => [node.key, node]));
  const cells: (StoreNode | null)[] = nodes.length % 2 === 1 ? [...nodes, null] : nodes;
  const rows: (StoreNode | null)[][] = [];
  for (let index = 0; index < cells.length; index += 2) rows.push(cells.slice(index, index + 2));

  return (
    <View style={styles.grid}>
      {rows.map((row, rowIndex) => (
        <View key={rowIndex} style={styles.row}>
          {row.map((node, cellIndex) => (
            <View key={node ? `${node.key}-${cellIndex}` : 'filler'} style={styles.cell}>
              {node ? (
                variant === 'card' ? (
                  <TypeCard name={localText(node.title, language)} imageUrl={nodeCover(byKey, node)} onPress={() => openStoreNode(doc, node, language)} />
                ) : (
                  <FolderCard name={localText(node.title, language)} imageUrl={nodeCover(byKey, node)} onPress={() => openStoreNode(doc, node, language)} />
                )
              ) : null}
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}

export function nodeChildren(byKey: Map<string, StoreNode>, node: StoreNode | undefined): StoreNode[] {
  return childNodes(byKey, node);
}

const styles = StyleSheet.create({
  grid: { gap: space.gap },
  row: { flexDirection: 'row', gap: space.gap },
  cell: { flex: 1 },
});
