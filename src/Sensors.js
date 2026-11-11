/*
 * Sensors are mostly separate in both the back and frontend so we
 * keep retrieval/handling of them separate from the main App class.
*/

import React, { useState, useEffect } from 'react';
import { Card, CardHeader,
    Table, TableHead, TableBody, TableRow, TableCell,
    Tooltip, makeStyles } from '@material-ui/core';
import WarningIcon from '@material-ui/icons/Warning';
import axios from 'axios';
import { formatDistance } from 'date-fns';
const axios_inst = axios.create({
        headers: {"X-Requested-With": "axios"}
    });

export default function SensorsCard(props) {
    const classes = makeStyles(theme => ({
        card: {
            marginTop: 10,
        },
        cardContent: {
            margin: 0,
        },
        cardHeader: {
            paddingBottom: 0,
        },
        reading: {
            whiteSpace: 'nowrap',
        },
        staleReading: {
            display: 'inline-flex',
            color: theme.palette.warning.main,
            marginLeft: theme.spacing(0.5),
            verticalAlign: 'text-bottom',
            cursor: 'help',
        },
    }))();

    const [sensors, setSensors] = useState([]);
    const [now, setNow] = useState(Date.now);

    useEffect(() => {
        const update = () => setNow(Date.now());
        const timer = setInterval(update, 60000);
        window.addEventListener('focus', update);
        document.addEventListener('visibilitychange', update);
        return () => {
            clearInterval(timer);
            window.removeEventListener('focus', update);
            document.removeEventListener('visibilitychange', update);
        };
    }, []);

    useEffect(() => {
        const fetchData = async () => {
            try {
                const result = await axios_inst.get('api/sensor/summary');
                setSensors(result.data);
            } catch (error) {
                console.log(error);
            }
        };

        fetchData();
    }, [props.refresh])

    const renderReading = function(sensor, metric_type, unit) {
        const reading = sensor.readings[metric_type];
        const stale = reading && now - new Date(reading.when).getTime() > 30 * 60 * 1000;
        const staleLabel = stale
            ? `Last reading received ${formatDistance(new Date(reading.when), now, {addSuffix: true})}`
            : '';
        return (
            <span className={classes.reading}>
                {reading ? Math.round(reading.value * 10) / 10 : '---'}{unit}
                {stale && (
                    <Tooltip title={<span>{staleLabel}</span>} arrow>
                        <span className={classes.staleReading} tabIndex={0}
                            role="img" aria-label={staleLabel}>
                            <WarningIcon fontSize="small" />
                        </span>
                    </Tooltip>
                )}
            </span>
        );
    }

    return (
        <Card className={classes.card}>
            <CardHeader title="Temperature readings" />
            <Table>
                <TableHead>
                    <TableRow>
                        <TableCell>Sensor</TableCell>
                        <TableCell align="right">Temp</TableCell>
                        <TableCell align="right">%RH</TableCell>
                    </TableRow>
                </TableHead>
                <TableBody>
                    {
                        sensors.map(sensor =>
                            (
                                <TableRow key={sensor.sensor_id}>
                                    <TableCell>{sensor.name}</TableCell>
                                    <TableCell align="right">
                                        {renderReading(sensor, 'temperature', '°C')}
                                    </TableCell>
                                    <TableCell align="right">
                                        {renderReading(sensor, 'humidity', '%')}
                                    </TableCell>
                                </TableRow>
                            )
                        )
                    }
                </TableBody>
            </Table>
        </Card>
    )
 }
