
import { useEffect, useState } from "react";
import api from "../api/axios";
import "./GeneralAccounts.css";

const formatBDT = (value) => `BDT ${Number(value || 0).toLocaleString("en-BD", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const GeneralAccounts = () => {
    const [summary, setSummary] = useState({
        total_income: 0,
        total_expense: 0,
        balance: 0
    });

    const [ledger, setLedger] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const [startDate, setStartDate] = useState("");
    const [endDate, setEndDate] = useState("");

    const fetchGeneralAccounts = async () => {
        try {
            setLoading(true);
            setError("");

            const [summaryResponse, ledgerResponse] = await Promise.all([
                api.get("/general-accounts/summary"),
                api.get("/general-accounts/ledger")
            ]);

            setSummary(summaryResponse.data.data);
            setLedger(ledgerResponse.data.data);
        } catch (error) {
            console.error("General Accounts Error:", error);

            setError(
                error.response?.data?.message ||
                "Failed to load general accounts data."
            );
        } finally {
            setLoading(false);
        }
    };

    const filterLedger = async () => {
        if (!startDate || !endDate) {
            setError("Please select both start date and end date.");
            return;
        }

        if (startDate > endDate) {
            setError("Start date cannot be after end date.");
            return;
        }

        try {
            setLoading(true);
            setError("");

            const response = await api.get(
                "/general-accounts/ledger/date-range",
                {
                    params: {
                        start_date: startDate,
                        end_date: endDate
                    }
                }
            );

            setLedger(response.data.data);
        } catch (error) {
            console.error("Ledger Filter Error:", error);

            setError(
                error.response?.data?.message ||
                "Failed to filter ledger."
            );
        } finally {
            setLoading(false);
        }
    };

    const resetFilter = async () => {
        setStartDate("");
        setEndDate("");
        await fetchGeneralAccounts();
    };

    useEffect(() => {
        fetchGeneralAccounts();
    }, []);

    if (loading) {
        return (
            <div className="general-accounts-container">
                <div className="general-accounts-loading">
                    Loading General Accounts...
                </div>
            </div>
        );
    }

    return (
        <div className="general-accounts-container">
            <div className="general-accounts-header">
                <div>
                    <h2>General Accounts</h2>
                    <p>Institute-wide income, expense and ledger</p>
                </div>
            </div>

            {error && (
                <div className="general-accounts-error">
                    {error}
                </div>
            )}

            <div className="general-accounts-summary">
                <div className="account-summary-card">
                    <h4>Total Income</h4>
                    <h2>{formatBDT(summary.total_income)}</h2>
                </div>

                <div className="account-summary-card">
                    <h4>Total Expense</h4>
                    <h2>{formatBDT(summary.total_expense)}</h2>
                </div>

                <div className="account-summary-card">
                    <h4>Current Balance</h4>
                    <h2>{formatBDT(summary.balance)}</h2>
                </div>
            </div>

            <div className="general-accounts-table-section">
                <div className="table-header">
                    <h3>General Ledger</h3>
                </div>

                <div className="ledger-filter">
                    <div>
                        <label>Start Date</label>
                        <input
                            type="date"
                            value={startDate}
                            onChange={(e) => setStartDate(e.target.value)}
                        />
                    </div>

                    <div>
                        <label>End Date</label>
                        <input
                            type="date"
                            value={endDate}
                            onChange={(e) => setEndDate(e.target.value)}
                        />
                    </div>

                    <button onClick={filterLedger}>
                        Filter
                    </button>

                    <button onClick={resetFilter}>
                        Reset
                    </button>
                </div>

                <div className="table-responsive">
                    <table className="general-accounts-table">
                        <thead>
                            <tr>
                                <th>Date</th>
                                <th>Type</th>
                                <th>Category / Source</th>
                                <th>Description</th>
                                <th>Amount</th>
                            </tr>
                        </thead>

                        <tbody>
                            {ledger.length === 0 ? (
                                <tr>
                                    <td colSpan="5" className="no-data">
                                        No ledger records found.
                                    </td>
                                </tr>
                            ) : (
                                ledger.map((item) => (
                                    <tr key={`${item.type}-${item.id}`}>
                                        <td>{item.transaction_date}</td>

                                        <td>
                                            <span
                                                className={
                                                    item.type === "income"
                                                        ? "ledger-income"
                                                        : "ledger-expense"
                                                }
                                            >
                                                {item.type === "income"
                                                    ? "Income"
                                                    : "Expense"}
                                            </span>
                                        </td>

                                        <td>{item.category}</td>

                                        <td>{item.description || "-"}</td>

                                        <td>
                                            {formatBDT(item.amount)}
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
};

export default GeneralAccounts;
