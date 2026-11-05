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
            color: theme.palette.warning.main,
            marginLeft: theme.spacing(0.5),
            verticalAlign: 'text-bottom',
        },
    }))();

    const [sensors, setSensors] = useState([]);
    const [sensorReadings, setSensorReadings] = useState([]);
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
                /* get sensors, then for each get the last readings */
                const result = await axios_inst.get('api/sensor/');
                setSensors(result.data);

                const readings = await Promise.all(result.data.map(async sensor => {
                        const lastResults = await axios_inst.get('api/sensor/' + sensor.sensor_id + '/readings');
                        return lastResults.data.map(x => ({"sensor_id": sensor.sensor_id, ...x}));
                }));
                setSensorReadings([].concat.apply([], readings));
            } catch (error) {
                console.log(error);
            }
        };

        fetchData();
    }, [props.refresh])

    const renderReading = function(sensor_id, metric_type, unit) {
        const match = sensorReadings.filter(reading => {
                return (reading.sensor_id === sensor_id) &&
                       (reading.metric_type === metric_type);
            });
        const reading = match.length === 1 ? match[0] : null;
        const stale = reading && now - new Date(reading.when).getTime() > 30 * 60 * 1000;
        return (
            <span className={classes.reading}>
                {reading ? Math.round(reading.value * 10) / 10 : '---'}{unit}
                {stale && (
                    <Tooltip title="Reading is more than 30 minutes old">
                        <WarningIcon fontSize="small" className={classes.staleReading}
                            titleAccess="Reading more than 30 minutes old" />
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
                                        {renderReading(sensor.sensor_id, 'temperature', '°C')}
                                    </TableCell>
                                    <TableCell align="right">
                                        {renderReading(sensor.sensor_id, 'humidity', '%')}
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
