import { TableData, TableRowItem, TableFooterItem }  from "../../models/tableData";
import styles from "./table.module.scss";

export interface TableProps {
    tableData: TableData,
    tableClassName?: string
}

const getTableRow = ({columnNames, tableRow, rowIndex}:{ columnNames: TableRowItem[], tableRow: TableRowItem, rowIndex: number })=> {
    return <tr className={styles.tableRow} key={`tableRow-${rowIndex}`}>{
        columnNames.map((columnValue, index) => {
            return <td key={`tableRow-${rowIndex}-${columnValue.key}-${index}`} className={styles.tableCell}>{tableRow[columnValue.key]}</td>
        })
    }</tr>;
};

export default function Table({tableData, tableClassName}: TableProps){
    const columnHeaderItem = tableData.columnNames.map((columnValue: TableRowItem, index: number) => {
        return <th className={styles.tableCell} 
            key={`headerTableCol-${index}`}
            scope="col">
            <strong>{columnValue.value}</strong>
        </th>;
    });
    const tableRows = tableData.rows.map((tableRow, rowIndex) => {
        return getTableRow({columnNames: tableData.columnNames, tableRow, rowIndex});
    });
    let footerRow;
    if(tableData.tableFooterContent){
        const footerContent = tableData.tableFooterContent.map((footerCellDetails: TableFooterItem, index: number) => 
            <td colSpan={footerCellDetails.cellWidth} 
                className={styles.tableCell} 
                key={`tableFooterRow-${index}`}>
                <strong>{footerCellDetails.footerValue}</strong>
            </td>);
        footerRow = <tfoot><tr>{footerContent}</tr></tfoot>;
    }
    const classes = [styles.table, tableClassName].filter(Boolean).join(" ");
    return (
        <table className={classes}>
            {tableData.caption && <caption>{tableData.caption}</caption>}
            <thead><tr className={styles.tableHeaderRow}>{columnHeaderItem}</tr></thead>
            <tbody>
                {tableRows}
            </tbody>
            {tableData.tableFooterContent && footerRow}
        </table>
    );
}