import React from 'react';
import { StyleSheet } from 'react-native';
import { ScrollView, Text, View } from './AdaptiveUI';
import colors from '../theme';

export default function AssistantTable({ table }) {
  if (!table || !Array.isArray(table.headers) || !Array.isArray(table.rows)) return null;

  return (
    <View style={styles.container}>
      {!!table.title && <Text style={styles.title}>{table.title}</Text>}
      <ScrollView horizontal showsHorizontalScrollIndicator>
        <View>
          <View style={styles.row}>
            {table.headers.map((header, index) => (
              <Text key={`header-${index}`} style={[styles.cell, styles.headerCell]}>{header}</Text>
            ))}
          </View>
          {table.rows.map((row, rowIndex) => (
            <View key={`row-${rowIndex}`} style={[styles.row, rowIndex % 2 === 1 && styles.alternateRow]}>
              {table.headers.map((_, columnIndex) => (
                <Text key={`cell-${rowIndex}-${columnIndex}`} style={styles.cell}>
                  {row[columnIndex] == null ? '—' : String(row[columnIndex])}
                </Text>
              ))}
            </View>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { backgroundColor: colors.background, borderRadius: 10, padding: 7, marginTop: 8, borderWidth: 1, borderColor: colors.border },
  title: { color: colors.ink, fontSize: 13, fontWeight: '800', marginBottom: 6 },
  row: { flexDirection: 'row' },
  alternateRow: { backgroundColor: colors.surface },
  cell: { minWidth: 100, maxWidth: 180, color: colors.ink, fontSize: 12, lineHeight: 17, paddingHorizontal: 7, paddingVertical: 6 },
  headerCell: { color: colors.primary, fontWeight: '800', borderBottomWidth: 1, borderBottomColor: colors.border },
});
