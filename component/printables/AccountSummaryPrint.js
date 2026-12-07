'use client';

import React from 'react';
import {
  Box,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import { GetCustomDate } from '@/utils/DateFetcher';

const formatAmount = (value) =>
  `₹ ${Number(value || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const formatDateTime = (value) => {
  if (!value) return '-';
  return new Date(value)
    .toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
      timeZone: 'Asia/Kolkata',
    })
    .replace(',', '');
};

const formatPaymentMode = (transaction) =>
  `${transaction.mop || 'N/A'}${transaction.remarks ? `: ${transaction.remarks}` : ''}`;

const AccountSummaryPrint = React.forwardRef(
  ({ filteredData, startDate, endDate, selectedMop, hotelName }, ref) => {
    const totals = filteredData.reduce(
      (summary, transaction) => ({
        credit: summary.credit + (Number(transaction.credit) || 0),
        debit: summary.debit + (Number(transaction.debit) || 0),
      }),
      { credit: 0, debit: 0 },
    );

    const paymentModes = filteredData.reduce((summary, transaction) => {
      const mode = transaction.mop || 'N/A';
      if (!summary[mode]) summary[mode] = { credit: 0, debit: 0 };
      summary[mode].credit += Number(transaction.credit) || 0;
      summary[mode].debit += Number(transaction.debit) || 0;
      return summary;
    }, {});

    const headerCellSx = {
      backgroundColor: '#142f50',
      color: '#fff',
      fontWeight: 700,
      border: '1px solid #cbd5e1',
    };
    const bodyCellSx = { border: '1px solid #cbd5e1' };

    return (
      <Box ref={ref} sx={{ p: 3, backgroundColor: '#fff', color: '#172033' }}>
        <Box
          sx={{
            display: 'flex',
            justifyContent: 'space-between',
            borderBottom: '3px solid #142f50',
            pb: 1.5,
            mb: 2,
          }}
        >
          <Box>
            <Typography variant="h4" fontWeight={800} color="#142f50">
              ACCOUNT SUMMARY
            </Typography>
            <Typography variant="subtitle1" fontWeight={700} color="#526174">
              LEDGER STATEMENT / PAYMENT ACTIVITY
            </Typography>
          </Box>
          <Box sx={{ textAlign: 'right', alignSelf: 'center' }}>
            <Typography variant="h6" fontWeight={800} color="#142f50">
              {hotelName || 'Hotel'}
            </Typography>
            <Typography variant="subtitle2" fontWeight={700} color="#526174">
              FINANCE &amp; ACCOUNTS
            </Typography>
          </Box>
        </Box>

        <TableContainer sx={{ mb: 2 }}>
          <Table size="small">
            <TableHead>
              <TableRow>
                {['ACCOUNT NAME', 'REPORT PERIOD', 'ACCOUNT TYPE', 'GENERATED ON'].map(
                  (label) => (
                    <TableCell key={label} sx={headerCellSx}>
                      {label}
                    </TableCell>
                  ),
                )}
              </TableRow>
            </TableHead>
            <TableBody>
              <TableRow>
                <TableCell sx={bodyCellSx}>Main Account / Cashier Account</TableCell>
                <TableCell sx={bodyCellSx}>
                  {GetCustomDate(startDate) || '-'} – {GetCustomDate(endDate) || '-'}
                </TableCell>
                <TableCell sx={bodyCellSx}>
                  {selectedMop === 'All' ? 'All payment modes' : selectedMop}
                </TableCell>
                <TableCell sx={bodyCellSx}>{formatDateTime(new Date())}</TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </TableContainer>

        <Typography variant="h6" fontWeight={800} color="#142f50" mb={1}>
          ACCOUNT TOTALS OVERVIEW
        </Typography>
        <TableContainer sx={{ mb: 2 }}>
          <Table size="small">
            <TableHead>
              <TableRow>
                {['METRIC', 'DETAILS', 'AMOUNT (₹)'].map((label) => (
                  <TableCell key={label} sx={headerCellSx}>
                    {label}
                  </TableCell>
                ))}
              </TableRow>
            </TableHead>
            <TableBody>
              <TableRow>
                <TableCell sx={bodyCellSx}>TOTAL DEBIT</TableCell>
                <TableCell sx={bodyCellSx}>All non-expense entries in selected period</TableCell>
                <TableCell align="right" sx={{ ...bodyCellSx, color: '#21804d', fontWeight: 700 }}>
                  {formatAmount(totals.debit)}
                </TableCell>
              </TableRow>
              <TableRow>
                <TableCell sx={bodyCellSx}>TOTAL CREDIT</TableCell>
                <TableCell sx={bodyCellSx}>Expenses recorded in selected period</TableCell>
                <TableCell align="right" sx={{ ...bodyCellSx, color: '#b4232f', fontWeight: 700 }}>
                  {formatAmount(totals.credit)}
                </TableCell>
              </TableRow>
              <TableRow sx={{ backgroundColor: '#e2e8f0' }}>
                <TableCell sx={{ ...bodyCellSx, fontWeight: 700 }}>AVAILABLE BALANCE</TableCell>
                <TableCell sx={{ ...bodyCellSx, fontWeight: 700 }}>Total debit − total credit</TableCell>
                <TableCell align="right" sx={{ ...bodyCellSx, fontWeight: 700 }}>
                  {formatAmount(totals.debit - totals.credit)}
                </TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </TableContainer>

        <Typography variant="h6" fontWeight={800} color="#142f50" mb={1}>
          PAYMENT MODE SUMMARY
        </Typography>
        <TableContainer sx={{ mb: 2 }}>
          <Table size="small">
            <TableHead>
              <TableRow>
                {['PAYMENT MODE', 'DEBIT (₹)', 'CREDIT (₹)', 'AVAILABLE BALANCE (₹)'].map(
                  (label) => (
                    <TableCell key={label} align={label === 'PAYMENT MODE' ? 'left' : 'right'} sx={headerCellSx}>
                      {label}
                    </TableCell>
                  ),
                )}
              </TableRow>
            </TableHead>
            <TableBody>
              {Object.entries(paymentModes).map(([mode, amounts]) => (
                <TableRow key={mode}>
                  <TableCell sx={bodyCellSx}>{mode}</TableCell>
                  <TableCell align="right" sx={{ ...bodyCellSx, color: '#21804d' }}>
                    {formatAmount(amounts.debit)}
                  </TableCell>
                  <TableCell align="right" sx={{ ...bodyCellSx, color: '#b4232f' }}>
                    {formatAmount(amounts.credit)}
                  </TableCell>
                  <TableCell align="right" sx={bodyCellSx}>
                    {formatAmount(amounts.debit - amounts.credit)}
                  </TableCell>
                </TableRow>
              ))}
              <TableRow sx={{ backgroundColor: '#e2e8f0' }}>
                <TableCell sx={{ ...bodyCellSx, fontWeight: 700 }}>TOTAL</TableCell>
                <TableCell align="right" sx={{ ...bodyCellSx, color: '#21804d', fontWeight: 700 }}>
                  {formatAmount(totals.debit)}
                </TableCell>
                <TableCell align="right" sx={{ ...bodyCellSx, color: '#b4232f', fontWeight: 700 }}>
                  {formatAmount(totals.credit)}
                </TableCell>
                <TableCell align="right" sx={{ ...bodyCellSx, fontWeight: 700 }}>
                  {formatAmount(totals.debit - totals.credit)}
                </TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </TableContainer>

        <Typography variant="h6" fontWeight={800} color="#142f50" mb={1}>
          TRANSACTION DETAILS
        </Typography>
        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow>
                {['DATE / TIME', 'DESCRIPTION', 'MODE / REMARKS', 'DEBIT (₹)', 'CREDIT (₹)'].map(
                  (label, index) => (
                    <TableCell key={label} align={index > 2 ? 'right' : 'left'} sx={headerCellSx}>
                      {label}
                    </TableCell>
                  ),
                )}
              </TableRow>
            </TableHead>
            <TableBody>
              {filteredData.map((transaction) => (
                <TableRow key={transaction.transactionId}>
                  <TableCell sx={bodyCellSx}>{formatDateTime(transaction.time_stamp)}</TableCell>
                  <TableCell sx={bodyCellSx}>{transaction.description}</TableCell>
                  <TableCell sx={bodyCellSx}>{formatPaymentMode(transaction)}</TableCell>
                  <TableCell align="right" sx={{ ...bodyCellSx, color: '#21804d' }}>
                    {transaction.debit ? formatAmount(transaction.debit) : '-'}
                  </TableCell>
                  <TableCell align="right" sx={{ ...bodyCellSx, color: '#b4232f' }}>
                    {transaction.credit ? formatAmount(transaction.credit) : '-'}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>

        <Box sx={{ mt: 2, p: 1.5, borderLeft: '4px solid #142f50', backgroundColor: '#f8fafc' }}>
          <Typography fontWeight={700}>LEDGER KEY</Typography>
          <Typography>
            <b>Debit</b> = room, restaurant, and income entries
          </Typography>
          <Typography>
            <b>Credit</b> = expenses
          </Typography>
          <Typography>
            <b>Available balance</b> = total debit − total credit
          </Typography>
        </Box>
        <Typography variant="caption" mt={2} display="block">
          {hotelName || 'Hotel'} ACCOUNTING &amp; FINANCE • CONFIDENTIAL
        </Typography>
      </Box>
    );
  },
);

AccountSummaryPrint.displayName = 'AccountSummaryPrint';

export { AccountSummaryPrint };
