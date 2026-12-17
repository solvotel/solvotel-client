'use client';
import { GetCustomDate } from '@/utils/DateFetcher';
import {
  Divider,
  styled,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';

import React from 'react';

const CustomTableCell = styled(TableCell)`
  border: 0px solid white;
  padding: 1px;
  font-size: 12px;
`;

// forwardRef is required for react-to-print
const TableOrderPrint = React.forwardRef((props, ref) => {
  const { orderData, profile, size } = props;
  const groupedFoodItems = (orderData?.food_items || []).reduce(
    (groups, item) => {
      const existingIndex = groups.findIndex(
        (group) =>
          group.item === item.item &&
          Number(group.rate) === Number(item.rate) &&
          Number(group.gst) === Number(item.gst),
      );

      if (existingIndex === -1) {
        groups.push({ ...item });
      } else {
        const existingItem = groups[existingIndex];
        groups[existingIndex] = {
          ...existingItem,
          qty: (Number(existingItem.qty) || 0) + (Number(item.qty) || 0),
          amount:
            (Number(existingItem.amount) || 0) + (Number(item.amount) || 0),
        };
      }

      return groups;
    },
    [],
  );

  // Calculate totals
  const calculateTotals = () => {
    const totalAmount =
      orderData?.food_items?.reduce(
        (acc, cur) => acc + cur.rate * cur.qty,
        0,
      ) || 0;
    const tax =
      orderData?.food_items?.reduce(
        (acc, cur) => acc + (cur.rate * cur.qty * cur.gst) / 100,
        0,
      ) || 0;
    const payable = totalAmount + tax;
    return { totalAmount, tax, payable };
  };

  const { totalAmount, tax, payable } = calculateTotals();

  return (
    <div
      ref={ref}
      style={{
        width: size, // "58mm" or "80mm"
        fontFamily: 'monospace',
        fontSize: '12px',
        padding: '5px',
      }}
    >
      <div style={{ textAlign: 'center' }}>
        <h3>ORDER SUMMARY</h3>
        <Divider sx={{ my: 1 }} />
        <h2 style={{ margin: 0, fontWeight: 'bold' }}>{profile.res_name}</h2>
        <p style={{ margin: 0 }}>
          {profile.res_address_line1}, {profile.res_address_line2}
        </p>
        <p style={{ margin: 0 }}>
          {profile.res_district}, {profile.res_state}, {profile.res_pincode}
        </p>
        <p style={{ margin: 0 }}>
          Phone: {profile.res_mobile}{' '}
          {profile.res_alt_mobile && ` | ${profile.res_alt_mobile}`}
        </p>
        {profile.res_gst_no && (
          <p style={{ margin: 0 }}>GST: {profile.res_gst_no}</p>
        )}
        {profile.res_ffsai_no && (
          <p style={{ margin: 0 }}>FSSAI No: {profile.res_ffsai_no}</p>
        )}
      </div>
      <Divider sx={{ my: 1 }} />
      <p>
        {orderData?.temp_room_no
          ? `Room No: ${orderData?.temp_room_no?.split('|')[1]}`
          : `Table No: ${orderData?.table?.table_no || 'N/A'}`}
        {' | '}
        Bill: {orderData?.order_id}
      </p>
      <p>
        Date: {GetCustomDate(orderData?.date)} | Time: {orderData?.time}
      </p>

      <Divider sx={{ my: 1 }} />

      <TableContainer>
        <Table size="small">
          <TableHead>
            <TableRow>
              <CustomTableCell
                sx={{ fontWeight: 600, textAlign: 'left !important' }}
              >
                Item
              </CustomTableCell>
              <CustomTableCell align="right" sx={{ fontWeight: 600 }}>
                Qty
              </CustomTableCell>
              <CustomTableCell align="right" sx={{ fontWeight: 600 }}>
                Rate
              </CustomTableCell>
              <CustomTableCell align="right" sx={{ fontWeight: 600 }}>
                Amt
              </CustomTableCell>
            </TableRow>
          </TableHead>

          <TableBody>
            {groupedFoodItems.map((item, index) => (
              <TableRow key={index}>
                <CustomTableCell sx={{ textAlign: 'left !important' }}>
                  {item.item}

                  {item?.gst > 0 && (
                    <Typography
                      variant="caption"
                      display="block"
                      sx={{ fontSize: 9 }}
                    >
                      SGST: {item?.gst / 2}%, CGST: {item?.gst / 2}%
                    </Typography>
                  )}
                </CustomTableCell>

                <CustomTableCell align="right">{item.qty}</CustomTableCell>
                <CustomTableCell align="right">{item.rate}</CustomTableCell>
                <CustomTableCell align="right">{item.amount}</CustomTableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>

      <Divider sx={{ my: 1 }} />

      <div style={{ textAlign: 'right' }}>
        <p>Subtotal (Rate): ₹{totalAmount?.toFixed(2)}</p>
        <p>SGST: ₹{(tax / 2)?.toFixed(2)}</p>
        <p>CGST: ₹{(tax / 2)?.toFixed(2)}</p>
        <p style={{ fontWeight: 'bold' }}>Total: ₹{payable?.toFixed(2)}</p>
      </div>
      <div style={{ height: '3em' }} />
    </div>
  );
});

TableOrderPrint.displayName = 'TableOrderPrint'; // 👈 required

export { TableOrderPrint };
