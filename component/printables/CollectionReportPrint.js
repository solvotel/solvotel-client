'use client';
import React from 'react';
import {
  Box,
  styled,
  Typography,
  Table,
  TableBody,
  TableCell,
  TableRow,
  TableContainer,
} from '@mui/material';
import { GetCustomDate } from '@/utils/DateFetcher';

// styles

const HeadingCell = styled(TableCell)`
  border: 1px solid black;
  padding: 2px 5px;
  font-size: 15px;
  font-weight: 600;
  text-align: center;
`;
const BodyCell = styled(TableCell)`
  border: 1px solid black;
  padding: 2px 5px;
  font-size: 14px;
  text-align: center;
`;

const CustomTableContainer = styled(TableContainer)``;

// forwardRef is required for react-to-print
const CollectionReportPrint = React.forwardRef((props, ref) => {
  const {
    filteredData,
    startDate,
    endDate,
    stats,
    selectedMop,
    selectedType,
  } = props;

  const formatDateTime = (value, timeZone = 'Asia/Kolkata') => {
    if (!value) return '';
    return new Date(value)
      .toLocaleString('en-IN', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
        timeZone,
      })
      .replace(',', '');
  };

  const totalAmount = filteredData?.reduce(
    (sum, payment) => sum + (Number(payment.amount) || 0),
    0,
  );
  const totalRoomCollection = filteredData?.reduce(
    (sum, payment) =>
      sum + (payment.type === 'Room' ? Number(payment.amount) || 0 : 0),
    0,
  );
  const totalRestaurantCollection = filteredData?.reduce(
    (sum, payment) =>
      sum + (payment.type === 'Restaurant' ? Number(payment.amount) || 0 : 0),
    0,
  );
  const totalPayments = filteredData?.length || 0;

  const printStats = selectedMop
    ? {
        ...stats,
        totalAmount,
        totalRoomCollection,
        totalRestaurantCollection,
        totalPayments,
        mopStats: {
          [selectedMop]: {
            count: totalPayments,
            amount: totalAmount,
          },
        },
      }
    : stats;

  const displayedMopStats = selectedMop
    ? printStats?.mopStats
    : stats?.mopStats;

  return (
    <Box
      ref={ref}
      sx={{
        p: 3,
        backgroundColor: '#fff',
      }}
    >
      <Typography variant="h6" textAlign={'center'} fontWeight={600} mb={2}>
        Collection Report
      </Typography>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
        <Typography>
          Start Date:{' '}
          <span style={{ fontWeight: 600 }}>{GetCustomDate(startDate)}</span>
        </Typography>
        <Typography>
          End Date:{' '}
          <span style={{ fontWeight: 600 }}>{GetCustomDate(endDate)}</span>
        </Typography>
      </Box>
      <Typography mb={1}>
        Type: <span style={{ fontWeight: 600 }}>{selectedType || 'All'}</span>
      </Typography>

      {/* Summary */}
      <Box sx={{ mb: 2, p: 2, border: '1px solid black', borderRadius: 1 }}>
        <Typography variant="subtitle1" fontWeight={600} mb={1}>
          Collection Summary
        </Typography>
        {selectedMop && (
          <Typography variant="body2" mb={1}>
            Filtered by payment method: <strong>{selectedMop}</strong>
          </Typography>
        )}
        <Box sx={{ display: 'flex', gap: 3, flexWrap: 'wrap' }}>
          <Typography>
            Total Payments:{' '}
            <span style={{ fontWeight: 600 }}>
              {printStats?.totalPayments || 0}
            </span>
          </Typography>
          <Typography>
            Total Amount Collected:{' '}
            <span style={{ fontWeight: 600 }}>
              ₹{printStats?.totalAmount?.toFixed(2) || '0.00'}
            </span>
          </Typography>
          <Typography>
            Room Collection:{' '}
            <span style={{ fontWeight: 600 }}>
              ₹{printStats?.totalRoomCollection?.toFixed(2) || '0.00'}
            </span>
          </Typography>
          <Typography>
            Restaurant Collection:{' '}
            <span style={{ fontWeight: 600 }}>
              ₹{printStats?.totalRestaurantCollection?.toFixed(2) || '0.00'}
            </span>
          </Typography>
        </Box>

        {/* MOP-wise Stats */}
        <Typography variant="subtitle2" fontWeight={600} mt={1} mb={1}>
          Payment Method Breakdown:
        </Typography>
        <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
          {displayedMopStats &&
            Object.entries(displayedMopStats).map(([mop, data]) => (
              <Box
                key={mop}
                sx={{
                  p: 1,
                  border: '1px solid black',
                  borderRadius: 1,
                  minWidth: 120,
                  backgroundColor: '#f5f5f5',
                }}
              >
                <Typography variant="body2" fontWeight={600}>
                  {mop}
                </Typography>
                <Typography variant="body2">Payments: {data.count}</Typography>
                <Typography variant="body2">
                  Amount: ₹{data.amount.toFixed(2)}
                </Typography>
              </Box>
            ))}
        </Box>
      </Box>

      <CustomTableContainer>
        <Table>
          <TableBody>
            <TableRow>
              {[
                'Date & Time',
                'Source',
                'Customer Name',
                'Payment Method',
                'Amount ₹',
              ].map((item, index) => (
                <HeadingCell key={index} sx={{ fontWeight: 'bold' }}>
                  {item}
                </HeadingCell>
              ))}
            </TableRow>
            {filteredData?.map((payment, index) => (
              <TableRow key={index}>
                <BodyCell>{formatDateTime(payment.time_stamp)}</BodyCell>
                <BodyCell>
                  {payment.type}{' '}
                  <span style={{ fontSize: '0.875em' }}>{payment.uid}</span>
                </BodyCell>
                <BodyCell>{payment.customer_name || 'N/A'}</BodyCell>
                <BodyCell>{`${payment.mop}${payment.remarks ? `: ${payment.remarks}` : ''}`}</BodyCell>
                <BodyCell align="right">₹{payment.amount.toFixed(2)}</BodyCell>
              </TableRow>
            ))}
            {/* Totals Row */}
            <TableRow>
              <HeadingCell
                colSpan={4}
                sx={{ textAlign: 'center', fontWeight: 'bold' }}
              >
                TOTAL
              </HeadingCell>
              <HeadingCell sx={{ fontWeight: 'bold', textAlign: 'center' }}>
                ₹{stats?.totalAmount?.toFixed(2) || '0.00'}
              </HeadingCell>
            </TableRow>
          </TableBody>
        </Table>
      </CustomTableContainer>
      <Typography variant="body2" mt={2}>
        Report generated from: www.solvotel.com
      </Typography>
    </Box>
  );
});

CollectionReportPrint.displayName = 'CollectionReportPrint'; // 👈 required

export { CollectionReportPrint };
