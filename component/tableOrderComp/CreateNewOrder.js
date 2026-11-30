import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Grid,
  IconButton,
  Autocomplete,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
  Paper,
  Table,
} from '@mui/material';
import DeleteIcon from '@mui/icons-material/Delete';

const CreateNewOrder = ({
  formOpen,
  setFormOpen,
  editing,
  formData,
  setFormData,
  tables,
  menuItems,
  selectedItem,
  setSelectedItem,
  handleSave,
  activeRooms,
}) => {
  const handleItemSelect = () => {
    if (!selectedItem) return;
    const itemObj = menuItems.find((m) => m.documentId === selectedItem);
    if (!itemObj) return;

    const existingIndex = formData.food_items.findIndex(
      (item) => item.item === itemObj.item,
    );

    if (existingIndex !== -1) {
      const updatedItems = [...formData.food_items];
      const existingItem = { ...updatedItems[existingIndex] };
      existingItem.qty = (parseFloat(existingItem.qty) || 0) + 1;
      existingItem.amount = parseFloat(
        (
          existingItem.qty *
          (parseFloat(existingItem.rate) || 0) *
          (1 + (parseFloat(existingItem.gst) || 0) / 100)
        ).toFixed(2),
      );
      updatedItems[existingIndex] = existingItem;

      setFormData({ ...formData, food_items: updatedItems });
      setSelectedItem('');
      return;
    }

    const rate = parseFloat(itemObj.rate) || 0;
    const gstPercent = parseFloat(itemObj.gst) || 0;
    const amount = rate + (rate * gstPercent) / 100;

    const newItem = {
      item: itemObj.item,
      hsn: itemObj.hsn || '',
      rate,
      qty: 1,
      gst: gstPercent,
      amount: parseFloat(amount.toFixed(2)),
    };

    setFormData({
      ...formData,
      food_items: [...formData.food_items, newItem],
    });

    setSelectedItem('');
  };

  const handleItemChange = (index, field, value) => {
    const updated = [...formData.food_items];
    const item = { ...updated[index] };
    const numericValue = parseFloat(value) || null;

    item[field] = numericValue;

    const rate = parseFloat(item.rate) || null;
    const qty = parseFloat(item.qty) || 1;
    const gst = parseFloat(item.gst) || null;
    const amount = parseFloat(item.amount) || null;

    if (field === 'rate' || field === 'gst' || field === 'qty') {
      // Forward calculation
      const newAmount = qty * rate * (1 + gst / 100);
      item.amount = parseFloat(newAmount.toFixed(2));
    } else if (field === 'amount') {
      // Reverse calculation
      const base = amount / qty;
      const newRate = base / (1 + gst / 100);
      item.rate = parseFloat(newRate.toFixed(2));
    }

    updated[index] = item;
    setFormData({ ...formData, food_items: updated });
  };

  return (
    <>
      <Dialog
        open={formOpen}
        onClose={() => setFormOpen(false)}
        maxWidth="md"
        fullWidth
      >
        <DialogTitle>{editing ? 'Edit Order' : 'Create Order'}</DialogTitle>
        <DialogContent dividers>
          <Grid container spacing={2}>
            <Grid size={{ xs: 12, md: 6 }}>
              <TextField
                select
                margin="dense"
                label="Select Table"
                size="small"
                fullWidth
                InputLabelProps={{ shrink: true }}
                value={formData.table || ''}
                onChange={(e) =>
                  setFormData({ ...formData, table: e.target.value })
                }
                SelectProps={{ native: true }}
              >
                <option value="">-- Select --</option>
                {tables?.map((table) => (
                  <option key={table.documentId} value={table.documentId}>
                    {table?.table_no}
                  </option>
                ))}
              </TextField>
            </Grid>
            <Grid size={{ xs: 12, md: 6 }}>
              <TextField
                select
                margin="dense"
                label="Select Room No"
                size="small"
                fullWidth
                InputLabelProps={{ shrink: true }}
                value={formData.temp_room_no || ''}
                onChange={(e) =>
                  setFormData({ ...formData, temp_room_no: e.target.value })
                }
                SelectProps={{ native: true }}
              >
                <option value="">-- Select --</option>
                {activeRooms?.map((room, index) => (
                  <option
                    key={index}
                    value={`${room.booking_id}|${room.room_no}`}
                  >
                    {room.room_no}
                  </option>
                ))}
              </TextField>
            </Grid>
          </Grid>

          {/* Items Section */}
          <Typography variant="h6" gutterBottom>
            Items
          </Typography>

          <Grid container spacing={2} alignItems="center" mb={2}>
            <Grid item size={{ xs: 10 }}>
              <Autocomplete
                options={menuItems || []}
                value={
                  menuItems?.find((item) => item.documentId === selectedItem) ||
                  null
                }
                getOptionLabel={(option) => option?.item || ''}
                isOptionEqualToValue={(option, value) =>
                  option.documentId === value.documentId
                }
                onChange={(_, value) =>
                  setSelectedItem(value?.documentId || '')
                }
                renderInput={(params) => (
                  <TextField
                    {...params}
                    margin="dense"
                    label="Select Menu Item"
                    size="small"
                    fullWidth
                  />
                )}
              />
            </Grid>
            <Grid item size={{ xs: 2 }}>
              <Button
                variant="contained"
                color="secondary"
                fullWidth
                onClick={handleItemSelect}
              >
                Add
              </Button>
            </Grid>
          </Grid>

          {formData.food_items?.length > 0 && (
            <TableContainer component={Paper} sx={{ borderRadius: 1, mb: 3 }}>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    {[
                      'Name',
                      'HSN',
                      'Rate',
                      'Qty',
                      'GST %',
                      'Total',
                      'Actions',
                    ].map((h) => (
                      <TableCell key={h}>{h}</TableCell>
                    ))}
                  </TableRow>
                </TableHead>
                <TableBody>
                  {formData.food_items.map((item, idx) => (
                    <TableRow key={idx}>
                      <TableCell>{item.item}</TableCell>
                      <TableCell>{item.hsn}</TableCell>

                      {/* Rate */}
                      <TableCell>
                        <TextField
                          size="small"
                          value={item.rate ?? ''}
                          inputProps={{ inputMode: 'decimal' }}
                          onChange={(e) => {
                            const value = e.target.value;
                            if (/^\d*\.?\d*$/.test(value)) {
                              handleItemChange(idx, 'rate', value);
                            }
                          }}
                          sx={{ width: 80 }}
                        />
                      </TableCell>

                      {/* Qty */}
                      <TableCell>
                        <TextField
                          size="small"
                          value={item.qty ?? ''}
                          inputProps={{ inputMode: 'numeric' }}
                          onChange={(e) => {
                            const value = e.target.value;
                            if (/^\d*$/.test(value)) {
                              handleItemChange(idx, 'qty', value);
                            }
                          }}
                          sx={{ width: 60 }}
                        />
                      </TableCell>

                      {/* GST */}
                      <TableCell>
                        <TextField
                          size="small"
                          value={item.gst ?? ''}
                          inputProps={{ inputMode: 'decimal' }}
                          onChange={(e) => {
                            const value = e.target.value;
                            if (
                              /^\d*\.?\d*$/.test(value) &&
                              Number(value) <= 100
                            ) {
                              handleItemChange(idx, 'gst', value);
                            }
                          }}
                          sx={{ width: 60 }}
                        />
                      </TableCell>

                      {/* Total (Editable for reverse calc) */}
                      <TableCell>
                        <TextField
                          size="small"
                          value={item.amount ?? ''}
                          onChange={(e) => {
                            const value = e.target.value;

                            // Allow only positive numbers with optional decimal
                            if (/^\d*\.?\d*$/.test(value)) {
                              handleItemChange(idx, 'amount', value);
                            }
                          }}
                          inputProps={{
                            inputMode: 'decimal',
                          }}
                          sx={{ width: 100 }}
                        />
                      </TableCell>

                      {/* Delete */}
                      <TableCell>
                        <IconButton
                          color="error"
                          onClick={() => {
                            const updated = formData.food_items.filter(
                              (_, i) => i !== idx,
                            );
                            setFormData({
                              ...formData,
                              food_items: updated,
                            });
                          }}
                          size="small"
                        >
                          <DeleteIcon fontSize="inherit" />
                        </IconButton>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          )}

          <TextField
            margin="dense"
            label="KOT Notes"
            size="small"
            fullWidth
            multiline
            minRows={2}
            value={formData.kot_notes || ''}
            onChange={(e) =>
              setFormData({ ...formData, kot_notes: e.target.value })
            }
            sx={{ mb: 2 }}
          />

          {/* Summary Section */}
          <Typography variant="h6" gutterBottom>
            Summary
          </Typography>
          {(() => {
            const totalAmount = formData.food_items.reduce(
              (acc, cur) => acc + cur.rate * cur.qty,
              0,
            );
            const tax = formData.food_items.reduce(
              (acc, cur) => acc + (cur.rate * cur.qty * cur.gst) / 100,
              0,
            );
            const payable = totalAmount + tax;

            return (
              <Grid container spacing={2} mb={2}>
                <Grid item size={{ xs: 12, sm: 3 }}>
                  <Typography>
                    Total: <b>{totalAmount.toFixed(2)}</b>
                  </Typography>
                </Grid>
                <Grid item size={{ xs: 12, sm: 3 }}>
                  <Typography>
                    SGST: <b>{(tax / 2).toFixed(2)}</b>
                  </Typography>
                </Grid>
                <Grid item size={{ xs: 12, sm: 3 }}>
                  <Typography>
                    CGST: <b>{(tax / 2).toFixed(2)}</b>
                  </Typography>
                </Grid>
                <Grid item size={{ xs: 12, sm: 3 }}>
                  <Typography>
                    Payable: <b>{payable.toFixed(2)}</b>
                  </Typography>
                </Grid>
              </Grid>
            );
          })()}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setFormOpen(false)}>Cancel</Button>
          <Button onClick={handleSave} variant="contained">
            {editing ? 'Update' : 'Create'}
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
};

export default CreateNewOrder;
